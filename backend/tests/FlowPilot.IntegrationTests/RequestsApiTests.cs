using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Infrastructure.Seed;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FlowPilot.IntegrationTests;

/// <summary>Spec 0004 — Talepler API'si, gerçek PostgreSQL'e karşı.</summary>
[Trait("Category", "Integration")]
public sealed class RequestsApiTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly string[] RequestFields =
    [
        "id", "code", "projectId", "type", "title", "description", "requester", "priority", "status",
        "createdAt", "updatedAt", "dueDate", "details",
    ];

    // ---------------------------------------------------------------- okuma (AC-3, AC-4)

    [Fact]
    public async Task List_returns_seed_requests_ordered_by_code_with_frontend_fields()
    {
        await using var api = await StartAsync(seed: true);
        // Kod sırası ile kimlik/ekleme sırasının ayrıştığını görmek için kodu küçük, kimliği büyük bir talep.
        await api.InsertRawRequestAsync("zzz-first-by-code", "TLP-000");

        using var response = await api.Client.GetAsync("/api/requests", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var list = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!.AsArray();
        Assert.Equal(
            ["TLP-000", "TLP-001", "TLP-002", "TLP-003", "TLP-004", "TLP-005", "TLP-006"],
            list.Select(item => (string)item!["code"]!));

        var expected = SeedRequestsJson().Single(item => (string)item!["id"]! == "tlp-001")!;
        var first = list.Single(item => (string)item!["id"]! == "tlp-001")!;
        Assert.Equal(RequestFields.Order(), first.AsObject().Select(pair => pair.Key).Order());
        Assert.True(JsonNode.DeepEquals(expected, first), first.ToJsonString());

        // dueDate olmayan talepte alan hiç yazılmaz (frontend tipinde isteğe bağlı).
        var noDue = list.Single(item => (string)item!["id"]! == "tlp-004")!.AsObject();
        Assert.False(noDue.ContainsKey("dueDate"));
    }

    [Fact]
    public async Task List_returns_empty_array_when_there_are_no_requests()
    {
        await using var api = await StartAsync(seed: false);

        using var response = await api.Client.GetAsync("/api/requests", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("[]", await response.Content.ReadAsStringAsync(Token));
    }

    [Fact]
    public async Task Get_by_known_id_returns_that_request()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.Client.GetAsync("/api/requests/tlp-002", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token));
        var expected = SeedRequestsJson().Single(item => (string)item!["id"]! == "tlp-002");
        Assert.True(JsonNode.DeepEquals(expected, body), body!.ToJsonString());
    }

    [Fact]
    public async Task Get_by_unknown_id_returns_404_problem_details_without_internals()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.Client.GetAsync("/api/requests/olmayan-talep", Token);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var text = await response.Content.ReadAsStringAsync(Token);
        Assert.Equal("Talep bulunamadı", (string?)JsonNode.Parse(text)!["title"]);
        AssertNoInternals(text);
        Assert.DoesNotContain("olmayan-talep", text);
    }

    // ---------------------------------------------------------------- oluşturma (AC-5, AC-6)

    private static JsonObject NewWorkBody() => new()
    {
        ["projectId"] = "prj-104",
        ["type"] = "new",
        ["title"] = "Yeni rapor ekranı",
        ["description"] = "Yöneticiler için aylık özet raporu.",
        ["requester"] = "Finans Birimi",
        ["priority"] = "Yüksek",
        ["status"] = "Değerlendirmede",
        ["dueDate"] = "2027-01-15T00:00:00.000Z",
        ["details"] = new JsonObject
        {
            ["businessGoal"] = "Raporlamayı hızlandırmak",
            ["targetUsers"] = "Yöneticiler",
            ["expectedBenefit"] = "Haftada 4 saat kazanç",
        },
    };

    private static JsonObject ChangeBody() => new()
    {
        ["projectId"] = "prj-101",
        ["type"] = "change",
        ["title"] = "Oturum süresi uzatılsın",
        ["description"] = "Kullanıcı oturumu 15 yerine 30 dakika açık kalsın.",
        ["priority"] = "Orta",
        ["details"] = new JsonObject
        {
            ["affectedSystem"] = "Müşteri Portalı",
            ["currentBehavior"] = "15 dakikada oturum kapanıyor",
            ["desiredBehavior"] = "30 dakikada kapansın",
            ["changeReason"] = "Kullanıcı şikâyetleri",
            ["impactLevel"] = "Düşük",
        },
    };

    [Fact]
    public async Task Create_new_work_request_returns_201_and_persists()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", NewWorkBody().ToJsonString());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!.AsObject();
        Assert.Equal($"/api/requests/{created["id"]}", response.Headers.Location?.OriginalString);
        Assert.Equal(RequestFields.Order(), created.Select(pair => pair.Key).Order());
        Assert.Equal("new", (string?)created["type"]);
        Assert.Equal("Değerlendirmede", (string?)created["status"]);
        Assert.Equal("Finans Birimi", (string?)created["requester"]);
        Assert.Equal("2027-01-15T00:00:00.000Z", (string?)created["dueDate"]);
        Assert.True(JsonNode.DeepEquals(NewWorkBody()["details"], created["details"]));

        var reread = await api.GetJsonAsync($"/api/requests/{created["id"]}");
        Assert.True(JsonNode.DeepEquals(created, reread), reread.ToJsonString());
    }

    [Fact]
    public async Task Create_change_request_returns_201_and_persists()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", ChangeBody().ToJsonString());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!.AsObject();
        Assert.Equal("change", (string?)created["type"]);
        Assert.False(created.ContainsKey("dueDate"));
        Assert.Equal("", (string?)created["requester"]);
        Assert.True(JsonNode.DeepEquals(ChangeBody()["details"], created["details"]));
        Assert.True(JsonNode.DeepEquals(created, await api.GetJsonAsync($"/api/requests/{created["id"]}")));
    }

    [Fact]
    public async Task Create_defaults_status_to_taslak_and_trims()
    {
        await using var api = await StartAsync(seed: true);
        var body = ChangeBody();
        body["title"] = "   Kırpılacak başlık   ";
        body["description"] = "\t Kırpılacak açıklama metni \n";
        body["requester"] = "  Destek Birimi  ";

        using var response = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", body.ToJsonString());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await api.GetJsonAsync($"/api/requests/{JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!["id"]}");
        Assert.Equal("Taslak", (string?)created["status"]);
        Assert.Equal("Kırpılacak başlık", (string?)created["title"]);
        Assert.Equal("Kırpılacak açıklama metni", (string?)created["description"]);
        Assert.Equal("Destek Birimi", (string?)created["requester"]);
    }

    [Fact]
    public async Task Create_assigns_next_code_and_ignores_client_identity_fields()
    {
        await using var api = await StartAsync(seed: true);
        var body = NewWorkBody();
        body["id"] = "istemci-kimligi";
        body["code"] = "TLP-500";
        body["createdAt"] = "2020-01-01T00:00:00.000Z";
        body["updatedAt"] = "2020-01-02T00:00:00.000Z";

        var before = DateTimeOffset.UtcNow.AddMilliseconds(-1);
        using var first = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", body.ToJsonString());
        var after = DateTimeOffset.UtcNow.AddMilliseconds(1);
        using var second = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", NewWorkBody().ToJsonString());

        var one = JsonNode.Parse(await first.Content.ReadAsStringAsync(Token))!;
        var two = JsonNode.Parse(await second.Content.ReadAsStringAsync(Token))!;
        Assert.Equal("TLP-007", (string?)one["code"]);
        Assert.Equal("TLP-008", (string?)two["code"]);
        Assert.NotEqual("istemci-kimligi", (string?)one["id"]);
        Assert.NotEqual((string?)one["id"], (string?)two["id"]);
        Assert.Equal((string?)one["createdAt"], (string?)one["updatedAt"]);
        var createdAt = DateTimeOffset.Parse((string)one["createdAt"]!, System.Globalization.CultureInfo.InvariantCulture);
        Assert.InRange(createdAt, before, after);
        Assert.Equal(404, (int)(await api.Client.GetAsync("/api/requests/istemci-kimligi", Token)).StatusCode);
    }

    [Fact]
    public async Task Concurrent_creates_never_share_a_code()
    {
        await using var api = await StartAsync(seed: true);
        const int attempts = 10;

        var responses = await Task.WhenAll(Enumerable.Range(0, attempts).Select(_ =>
            api.SendJsonAsync(HttpMethod.Post, "/api/requests", NewWorkBody().ToJsonString())));

        try
        {
            Assert.All(responses, response =>
                Assert.Contains(response.StatusCode, new[] { HttpStatusCode.Created, HttpStatusCode.Conflict }));
            var created = responses.Where(response => response.StatusCode == HttpStatusCode.Created).ToList();
            Assert.NotEmpty(created);
            var codes = new List<string>();
            foreach (var response in created)
            {
                codes.Add((string)JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!["code"]!);
            }

            Assert.Equal(codes.Count, codes.Distinct().Count());
            foreach (var conflict in responses.Where(response => response.StatusCode == HttpStatusCode.Conflict))
            {
                var text = await conflict.Content.ReadAsStringAsync(Token);
                Assert.Equal("Talep kodu çakıştı", (string?)JsonNode.Parse(text)!["title"]);
                AssertNoInternals(text);
            }

            await using var context = api.Context();
            Assert.Equal(6 + created.Count, await context.Requests.CountAsync(Token));
            Assert.Equal(6 + created.Count, await context.Requests.Select(r => r.Code).Distinct().CountAsync(Token));
        }
        finally
        {
            foreach (var response in responses) response.Dispose();
        }
    }

    /// <summary>
    /// AC-6 409 yolu, deterministik (review 1, M-2): test <c>TLP-007</c> kodlu satırı commit etmeden yazar;
    /// API bu satırı görmez, aynı kodu üretir ve benzersiz indekste bekler. Test beklemeyi
    /// <c>pg_stat_activity</c>'den görünce commit eder; API 409 döner ve kendi kaydını yazmaz.
    /// </summary>
    [Fact]
    public async Task Create_with_colliding_code_returns_409_and_writes_nothing()
    {
        await using var api = await StartAsync(seed: true);

        await using var blocker = new NpgsqlConnection(api.ConnectionString);
        await blocker.OpenAsync(Token);
        await using var transaction = await blocker.BeginTransactionAsync(Token);
        await using (var insert = new NpgsqlCommand("""
            INSERT INTO requests (id, code, project_id, type, title, description, requester, priority, status, created_at, updated_at, details)
            VALUES ('tlp-engel', 'TLP-007', 'prj-101', 'new', 'Engelleyen talep', 'Engelleyen talep açıklaması', '', 'Orta', 'Taslak',
                    now(), now(), '{"businessGoal":"","targetUsers":"","expectedBenefit":""}'::jsonb)
            """, blocker, transaction))
        {
            await insert.ExecuteNonQueryAsync(Token);
        }

        var create = api.SendJsonAsync(HttpMethod.Post, "/api/requests", NewWorkBody().ToJsonString());
        await WaitForLockWaitAsync(api.ConnectionString, create);
        Assert.False(create.IsCompleted, "API isteği kilitte beklemeden tamamlandı.");
        await transaction.CommitAsync(Token);

        using var response = await create;
        var text = await response.Content.ReadAsStringAsync(Token);
        Assert.True(response.StatusCode == HttpStatusCode.Conflict, $"{(int)response.StatusCode} {text}");
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("Talep kodu çakıştı", (string?)JsonNode.Parse(text)!["title"]);
        AssertNoInternals(text);

        await using var context = api.Context();
        Assert.Equal(7, await context.Requests.CountAsync(Token));
        Assert.Equal("tlp-engel", await context.Requests.Where(r => r.Code == "TLP-007").Select(r => r.Id).SingleAsync(Token));
    }

    /// <summary>Bu veritabanında kilit bekleyen bir oturum görünene kadar bekler (en çok 15 sn).</summary>
    private static async Task WaitForLockWaitAsync(string connectionString, Task request)
    {
        // pg_stat_activity işlem içinde anlık görüntülenir; her yoklama ayrı bağlantı ve işlemle.
        var deadline = DateTime.UtcNow.AddSeconds(15);
        while (DateTime.UtcNow < deadline)
        {
            await using (var connection = new NpgsqlConnection(connectionString))
            {
                await connection.OpenAsync(Token);
                await using var command = new NpgsqlCommand("""
                    SELECT count(*) FROM pg_stat_activity
                    WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE 'INSERT INTO%requests%'
                    """, connection);
                if ((long)(await command.ExecuteScalarAsync(Token))! > 0) return;
            }

            if (request.IsCompleted) Assert.Fail("API isteği kilit beklemeden tamamlandı.");
            await Task.Delay(50, Token);
        }

        Assert.Fail("API isteği 15 sn içinde kilit beklemeye girmedi.");
    }

    // ---------------------------------------------------------------- doğrulama (AC-7)

    public static TheoryData<string, string, string> InvalidCreates() => new()
    {
        { "başlık 4", """{"title":"  abcd  "}""", "title" },
        { "başlık 121", $$"""{"title":"{{new string('a', 121)}}"}""", "title" },
        { "başlık boş", """{"title":"   "}""", "title" },
        { "açıklama 9", """{"description":"123456789"}""", "description" },
        { "açıklama 2001", $$"""{"description":"{{new string('a', 2001)}}"}""", "description" },
        { "açıklama boş", """{"description":" "}""", "description" },
        { "proje yok", """{"projectId":null}""", "projectId" },
        { "proje bilinmiyor", """{"projectId":"prj-yok"}""", "projectId" },
        { "tür", """{"type":"bug"}""", "type" },
        { "öncelik", """{"priority":"Acil"}""", "priority" },
        { "durum", """{"status":"Bitti"}""", "status" },
        { "etki düzeyi", """{"type":"change","details":{"impactLevel":"Kritik"}}""", "details.impactLevel" },
        { "talep sahibi 121", $$"""{"requester":"{{new string('a', 121)}}"}""", "requester" },
        { "ayrıntı 2001", $$$"""{"details":{"businessGoal":"{{{new string('a', 2001)}}}"}}""", "details.businessGoal" },
        { "bitiş tarihi", """{"dueDate":"25.11.2026"}""", "dueDate" },
    };

    [Theory]
    [MemberData(nameof(InvalidCreates))]
    public async Task Invalid_create_returns_400_with_field_errors_and_writes_nothing(string _, string overrides, string field)
    {
        await using var api = await StartAsync(seed: true);
        var body = NewWorkBody();
        foreach (var (key, value) in JsonNode.Parse(overrides)!.AsObject().ToList())
        {
            body[key] = value?.DeepClone();
        }

        var before = await api.SnapshotAsync();
        using var response = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", body.ToJsonString());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!;
        Assert.Equal("Talep doğrulanamadı", (string?)problem["title"]);
        var message = (string?)problem["errors"]![field]![0];
        Assert.False(string.IsNullOrWhiteSpace(message));
        Assert.Matches("[ğüşıöçĞÜŞİÖÇ]|seçin|en |olmalı|bulunamadı", message!);
        Assert.Equal(before, await api.SnapshotAsync());
    }

    [Theory]
    [InlineData("title", 5)]
    [InlineData("title", 120)]
    [InlineData("description", 10)]
    [InlineData("description", 2000)]
    [InlineData("requester", 120)]
    public async Task Boundary_lengths_are_accepted_on_create_and_update(string field, int length)
    {
        await using var api = await StartAsync(seed: true);
        var body = NewWorkBody();
        body[field] = new string('a', length);

        using var created = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", body.ToJsonString());
        using var updated = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-001",
            new JsonObject { [field] = new string('b', length) }.ToJsonString());

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
    }

    [Theory]
    [InlineData("""{"title":"abcd"}""", "title")]
    [InlineData("""{"description":"dokuz har"}""", "description")]
    [InlineData("""{"projectId":"prj-yok"}""", "projectId")]
    [InlineData("""{"status":"Bitti"}""", "status")]
    [InlineData("""{"title":null}""", "title")]
    [InlineData("""{"dueDate":"yarın"}""", "dueDate")]
    public async Task Invalid_update_returns_400_and_changes_nothing(string body, string field)
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-002", body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!;
        Assert.NotNull(problem["errors"]![field]);
        Assert.Equal(before, await api.SnapshotAsync());
    }

    /// <summary>AC-7 düzenleme tarafı sınır dışı uzunluklar (review 1, L-1); sınır içi değerler yukarıdaki testte.</summary>
    [Theory]
    [InlineData("title", 121)]
    [InlineData("description", 9)]
    [InlineData("description", 2001)]
    [InlineData("requester", 121)]
    public async Task Update_outside_length_boundaries_returns_400_and_changes_nothing(string field, int length)
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-002",
            new JsonObject { [field] = new string('b', length) }.ToJsonString());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!;
        Assert.NotNull(problem["errors"]![field]);
        Assert.Equal(before, await api.SnapshotAsync());
    }

    [Theory]
    [InlineData("Testing")]
    [InlineData("Development")]
    public async Task Malformed_body_returns_400_problem_details_without_internals(string environment)
    {
        await using var api = await StartAsync(seed: true, environment);
        var before = await api.SnapshotAsync();

        foreach (var (method, url) in new[]
                 {
                     (HttpMethod.Post, "/api/requests"),
                     (HttpMethod.Patch, "/api/requests/tlp-001"),
                     (HttpMethod.Patch, "/api/requests/tlp-001/status"),
                 })
        {
            // Yinelenen alanlar (review 1, M-1): üst düzeyde ve iç içe nesnede.
            foreach (var payload in new[]
                     {
                         "{bozuk", "", "[1,2]", "\"metin\"",
                         """{"title":"Birinci başlık","title":"İkinci başlık"}""",
                         """{"status":"Taslak","status":"Analizde"}""",
                         """{"details":{"businessGoal":"a","businessGoal":"b"}}""",
                     })
            {
                using var response = await api.SendJsonAsync(method, url, payload);
                var text = await response.Content.ReadAsStringAsync(Token);

                Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{method} {url} '{payload}': {(int)response.StatusCode} {text}");
                Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
                Assert.Equal("Geçersiz istek gövdesi", (string?)JsonNode.Parse(text)!["title"]);
                AssertNoInternals(text);
            }
        }

        // Bilinmeyen alanlar yok sayılır.
        var body = NewWorkBody();
        body["bilinmeyenAlan"] = "yok sayılır";
        using var accepted = await api.SendJsonAsync(HttpMethod.Post, "/api/requests", body.ToJsonString());
        Assert.Equal(HttpStatusCode.Created, accepted.StatusCode);
        Assert.False(JsonNode.Parse(await accepted.Content.ReadAsStringAsync(Token))!.AsObject().ContainsKey("bilinmeyenAlan"));
        Assert.Equal(before.Count + 1, (await api.SnapshotAsync()).Count);
    }

    /// <summary>
    /// B-14 (spec 0006 VERIFY round 1): JSON UTF-8'dir (RFC 8259); geçersiz UTF-8 baytları taşıyan gövde
    /// bozuk JSON'dur ve AC-7 gereği 400 ProblemDetails döner, hiçbir kayıt oluşmaz veya değişmez.
    /// </summary>
    [Fact]
    public async Task Invalid_utf8_body_returns_400_problem_details_and_writes_nothing()
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        // Geçerli JSON iskeleti; metin değerlerinin içinde geçersiz UTF-8 dizileri (yarım çok baytlı
        // karakter, tek başına devam baytı, aşırı uzun kodlama).
        byte[][] invalid = [[0xC3, 0x28], [0x80], [0xC0, 0xAF]];

        foreach (var (method, url, field) in new[]
                 {
                     (HttpMethod.Post, "/api/requests", "title"),
                     (HttpMethod.Patch, "/api/requests/tlp-001", "title"),
                     (HttpMethod.Patch, "/api/requests/tlp-001/status", "status"),
                 })
        {
            foreach (var bytes in invalid)
            {
                var body = method == HttpMethod.Post ? NewWorkBody() : [];
                body[field] = "YER_TUTUCU_DEGER";
                var json = Encoding.UTF8.GetBytes(body.ToJsonString());
                var marker = Encoding.UTF8.GetBytes("YER_TUTUCU_DEGER");
                var at = json.AsSpan().IndexOf(marker);
                byte[] payload = [.. json[..at], .. bytes, .. json[(at + marker.Length)..]];

                using var request = new HttpRequestMessage(method, url) { Content = new ByteArrayContent(payload) };
                request.Content.Headers.ContentType = new("application/json") { CharSet = "utf-8" };
                using var response = await api.Client.SendAsync(request, Token);
                var text = await response.Content.ReadAsStringAsync(Token);

                var label = $"{method} {url} {Convert.ToHexString(bytes)}";
                Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{label}: {(int)response.StatusCode} {text}");
                Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
                Assert.Equal("Geçersiz istek gövdesi", (string?)JsonNode.Parse(text)!["title"]);
                AssertNoInternals(text);
            }
        }

        Assert.Equal(before, await api.SnapshotAsync());
    }

    /// <summary>
    /// B-14 review 1, M-1: tek başına surrogate kaçışı (`\uD800`, `\uDC00`) geçerli UTF-8 baytlarıdır ama
    /// metne çevrilemez; değerde veya alan adında olsun, AC-7 gereği 400 ProblemDetails, kayıt yok.
    /// </summary>
    [Fact]
    public async Task Lone_surrogate_escape_returns_400_problem_details_and_writes_nothing()
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        foreach (var (method, url, field) in new[]
                 {
                     (HttpMethod.Post, "/api/requests", "title"),
                     (HttpMethod.Patch, "/api/requests/tlp-001", "title"),
                     (HttpMethod.Patch, "/api/requests/tlp-001/status", "status"),
                 })
        {
            // Geçerli gövdede yer tutucu, kaçış dizisiyle değiştirilir (yinelenen alan oluşmaz): değer, iç içe
            // `details` değeri ve alan adı.
            var inValue = method == HttpMethod.Post ? NewWorkBody() : [];
            inValue[field] = "YER_TUTUCU";
            var inDetails = method == HttpMethod.Post ? NewWorkBody() : new JsonObject { ["details"] = new JsonObject() };
            inDetails["details"]!["businessGoal"] = "YER_TUTUCU";
            var inName = method == HttpMethod.Post ? NewWorkBody() : [];
            inName["ALAN_TUTUCU"] = "x";
            foreach (var payload in new[]
                     {
                         inValue.ToJsonString().Replace("YER_TUTUCU", @"a\uD800b", StringComparison.Ordinal),
                         inDetails.ToJsonString().Replace("YER_TUTUCU", @"\uDC00", StringComparison.Ordinal),
                         inName.ToJsonString().Replace("ALAN_TUTUCU", @"al\uD800an", StringComparison.Ordinal),
                     })
            {
                using var response = await api.SendJsonAsync(method, url, payload);
                var text = await response.Content.ReadAsStringAsync(Token);

                Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{method} {url} '{payload}': {(int)response.StatusCode} {text}");
                Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
                Assert.Equal("Geçersiz istek gövdesi", (string?)JsonNode.Parse(text)!["title"]);
                AssertNoInternals(text);
            }
        }

        Assert.Equal(before, await api.SnapshotAsync());
    }

    /// <summary>B-14 review 1, M-2: başında UTF-8 BOM olan geçerli gövde bugünkü gibi kabul edilir (RFC 8259 §8.1).</summary>
    [Fact]
    public async Task Utf8_bom_prefixed_valid_body_is_accepted()
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        byte[] payload = [0xEF, 0xBB, 0xBF, .. Encoding.UTF8.GetBytes(NewWorkBody().ToJsonString())];
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/requests") { Content = new ByteArrayContent(payload) };
        request.Content.Headers.ContentType = new("application/json") { CharSet = "utf-8" };
        using var response = await api.Client.SendAsync(request, Token);

        Assert.True(response.StatusCode == HttpStatusCode.Created, $"{(int)response.StatusCode} {await response.Content.ReadAsStringAsync(Token)}");
        Assert.Equal(before.Count + 1, (await api.SnapshotAsync()).Count);
    }

    // ---------------------------------------------------------------- düzenleme (AC-8)

    [Fact]
    public async Task Update_changes_only_sent_fields()
    {
        await using var api = await StartAsync(seed: true);
        var original = await api.GetJsonAsync("/api/requests/tlp-002");

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-002",
            """{"title":"  Güncellenmiş başlık  ","priority":"Düşük","projectId":"prj-104","code":"TLP-900","createdAt":"2020-01-01T00:00:00.000Z"}""");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await api.GetJsonAsync("/api/requests/tlp-002");
        Assert.Equal("Güncellenmiş başlık", (string?)updated["title"]);
        Assert.Equal("Düşük", (string?)updated["priority"]);
        Assert.Equal("prj-104", (string?)updated["projectId"]);
        foreach (var unchanged in new[] { "id", "code", "createdAt", "type", "description", "requester", "status", "dueDate", "details" })
        {
            Assert.True(JsonNode.DeepEquals(original[unchanged], updated[unchanged]), unchanged);
        }

        Assert.True(string.CompareOrdinal((string)updated["updatedAt"]!, (string)original["updatedAt"]!) > 0);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(await response.Content.ReadAsStringAsync(Token)), updated));
    }

    [Fact]
    public async Task Update_type_change_resets_details()
    {
        await using var api = await StartAsync(seed: true);

        using var toNew = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-002", """{"type":"new"}""");
        using var sameType = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-001", """{"type":"new","title":"Aynı tür, yeni başlık"}""");
        using var toChange = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-004", """{"type":"change"}""");

        Assert.Equal(HttpStatusCode.OK, toNew.StatusCode);
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"businessGoal":"","targetUsers":"","expectedBenefit":""}"""),
            (await api.GetJsonAsync("/api/requests/tlp-002"))["details"]));
        var seedDetails = SeedRequestsJson().Single(item => (string)item!["id"]! == "tlp-001")!["details"];
        Assert.True(JsonNode.DeepEquals(seedDetails, (await api.GetJsonAsync("/api/requests/tlp-001"))["details"]));
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"affectedSystem":"","currentBehavior":"","desiredBehavior":"","changeReason":"","impactLevel":"Orta"}"""),
            (await api.GetJsonAsync("/api/requests/tlp-004"))["details"]));
    }

    [Fact]
    public async Task Update_null_due_date_removes_it()
    {
        await using var api = await StartAsync(seed: true);
        Assert.NotNull((await api.GetJsonAsync("/api/requests/tlp-001"))["dueDate"]);

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-001", """{"dueDate":null}""");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False((await api.GetJsonAsync("/api/requests/tlp-001")).AsObject().ContainsKey("dueDate"));
    }

    [Fact]
    public async Task Update_unknown_id_returns_404()
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/olmayan", """{"title":"Geçerli başlık"}""");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync(Token);
        Assert.Equal("Talep bulunamadı", (string?)JsonNode.Parse(text)!["title"]);
        AssertNoInternals(text);
        Assert.Equal(before, await api.SnapshotAsync());
    }

    // ---------------------------------------------------------------- durum (AC-9)

    [Fact]
    public async Task Set_status_changes_only_status_and_updated_at()
    {
        await using var api = await StartAsync(seed: true);
        var original = await api.GetJsonAsync("/api/requests/tlp-003");

        using var response = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-003/status",
            """{"status":"Testte","title":"Bu alan yok sayılır"}""");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await api.GetJsonAsync("/api/requests/tlp-003");
        Assert.Equal("Testte", (string?)updated["status"]);
        Assert.True(string.CompareOrdinal((string)updated["updatedAt"]!, (string)original["updatedAt"]!) > 0);
        foreach (var (key, value) in original.AsObject())
        {
            if (key is "status" or "updatedAt") continue;
            Assert.True(JsonNode.DeepEquals(value, updated[key]), key);
        }
    }

    [Fact]
    public async Task Set_status_rejects_unknown_status_and_unknown_id()
    {
        await using var api = await StartAsync(seed: true);
        var before = await api.SnapshotAsync();

        using var invalid = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-003/status", """{"status":"Bitti"}""");
        using var missing = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/tlp-003/status", "{}");
        using var unknown = await api.SendJsonAsync(HttpMethod.Patch, "/api/requests/olmayan/status", """{"status":"Testte"}""");

        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Equal("Geçersiz durum.", (string?)JsonNode.Parse(await invalid.Content.ReadAsStringAsync(Token))!["errors"]!["status"]![0]);
        Assert.Equal(HttpStatusCode.BadRequest, missing.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(before, await api.SnapshotAsync());
    }

    // ---------------------------------------------------------------- yardımcılar

    private static void AssertNoInternals(string text)
    {
        foreach (var marker in new[] { "   at ", "Exception", "SELECT", "Npgsql", "FlowPilot.", "requests\"", "stack" })
        {
            Assert.DoesNotContain(marker, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    private static JsonArray SeedRequestsJson()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly
            .GetManifestResourceStream("FlowPilot.Api.Infrastructure.Seed.requests.json")!;
        return JsonNode.Parse(stream)!.AsArray();
    }

    private async Task<Api> StartAsync(bool seed, string environment = "Testing")
    {
        var database = await postgres.CreateDatabaseAsync();
        await using (var context = Api.CreateContext(database))
        {
            await context.Database.MigrateAsync(Token);
            if (seed)
            {
                await DevelopmentSeeder.SeedAsync(context, Token);
            }
        }

        // "Testing": açılışta migration/seed yok; veri testin kurduğu veridir. "Development" yalnızca
        // geliştirici hata sayfası davranışını sınamak için (R3) — açılışta seed de çalışır.
        var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment(environment);
            host.UseSetting("ConnectionStrings:FlowPilot", database.ConnectionString);
        });
        return new Api(database, factory, factory.CreateClient());
    }

    private sealed class Api(TestDatabase database, WebApplicationFactory<Program> factory, HttpClient client) : IAsyncDisposable
    {
        public HttpClient Client { get; } = client;

        public static FlowPilotDbContext CreateContext(TestDatabase database) =>
            new(new DbContextOptionsBuilder<FlowPilotDbContext>().UseNpgsql(database.ConnectionString).Options);

        public FlowPilotDbContext Context() => CreateContext(database);

        public string ConnectionString => database.ConnectionString;

        public async Task InsertRawRequestAsync(string id, string code)
        {
            await using var context = Context();
            await context.Database.ExecuteSqlRawAsync(
                """
                INSERT INTO requests (id, code, project_id, type, title, description, requester, priority, status, created_at, updated_at, details)
                VALUES ({0}, {1}, 'prj-101', 'new', 'Ham talep başlığı', 'Ham talep açıklaması', '', 'Orta', 'Taslak',
                        '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
                        '{{"businessGoal":"","targetUsers":"","expectedBenefit":""}}'::jsonb)
                """,
                [id, code],
                Token);
        }

        public async Task<HttpResponseMessage> SendJsonAsync(HttpMethod method, string url, string json)
        {
            using var request = new HttpRequestMessage(method, url)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            };
            return await Client.SendAsync(request, Token);
        }

        public async Task<JsonNode> GetJsonAsync(string url)
        {
            using var response = await Client.GetAsync(url, Token);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!;
        }

        /// <summary>Tüm talep satırlarının metin hâli — "hiçbir şey değişmedi" kanıtı için.</summary>
        public async Task<List<string>> SnapshotAsync()
        {
            await using var context = Context();
            var rows = await context.Requests.AsNoTracking().OrderBy(r => r.Id).ToListAsync(Token);
            return rows.Select(r => string.Join("|", r.Id, r.Code, r.ProjectId, r.Type, r.Title, r.Description,
                r.Requester, r.Priority, r.Status, r.CreatedAt.ToString("O"), r.UpdatedAt.ToString("O"),
                r.DueDate?.ToString("O") ?? "-", r.Details)).ToList();
        }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await factory.DisposeAsync();
            await database.DisposeAsync();
        }
    }
}
