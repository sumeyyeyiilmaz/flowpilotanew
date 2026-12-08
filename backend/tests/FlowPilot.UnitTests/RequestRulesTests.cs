using System.Text.Json.Nodes;
using FlowPilot.Api.Modules.Requests;

namespace FlowPilot.UnitTests;

/// <summary>Spec 0004 — talep kuralları, veritabanısız (AC-6, AC-7, AC-8 kural kısmı).</summary>
public sealed class RequestRulesTests
{
    private static JsonObject ValidNewWork(Action<JsonObject>? change = null)
    {
        var body = new JsonObject
        {
            ["projectId"] = "prj-101",
            ["type"] = "new",
            ["title"] = "Geçerli başlık",
            ["description"] = "Yeterince uzun açıklama",
            ["priority"] = "Orta",
        };
        change?.Invoke(body);
        return body;
    }

    private static Dictionary<string, string> CreateErrors(JsonObject body)
    {
        var input = RequestRules.FromCreate(body);
        return RequestRules.Validate(input.Values, input.Errors);
    }

    private static WorkRequest ExistingChangeRequest() => new()
    {
        Id = "tlp-002",
        Code = "TLP-002",
        ProjectId = "prj-101",
        Type = "change",
        Title = "Mevcut başlık",
        Description = "Mevcut açıklama metni",
        Requester = "Bilgi Güvenliği Birimi",
        Priority = "Yüksek",
        Status = "Analizde",
        CreatedAt = new DateTimeOffset(2026, 10, 1, 0, 0, 0, TimeSpan.Zero),
        UpdatedAt = new DateTimeOffset(2026, 10, 2, 0, 0, 0, TimeSpan.Zero),
        DueDate = new DateTimeOffset(2026, 11, 20, 0, 0, 0, TimeSpan.Zero),
        Details = """{"affectedSystem":"Portal","currentBehavior":"a","desiredBehavior":"b","changeReason":"c","impactLevel":"Yüksek"}""",
    };

    [Fact]
    public void Valid_new_work_body_has_no_errors_and_defaults_status_and_empty_details()
    {
        var input = RequestRules.FromCreate(ValidNewWork());

        Assert.Empty(RequestRules.Validate(input.Values, input.Errors));
        Assert.Equal("Taslak", input.Values.Status);
        Assert.Equal("", input.Values.Requester);
        Assert.Null(input.Values.DueDate);
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"businessGoal":"","targetUsers":"","expectedBenefit":""}"""), input.Values.Details));
    }

    [Theory]
    [InlineData("    ", "Başlık zorunludur.")]
    [InlineData("  abcd  ", "Başlık en az 5 karakter olmalıdır.")]
    public void Title_lower_boundary_is_checked_after_trimming(string title, string message)
    {
        Assert.Equal(message, CreateErrors(ValidNewWork(b => b["title"] = title))["title"]);
        Assert.False(CreateErrors(ValidNewWork(b => b["title"] = "  abcde  ")).ContainsKey("title"));
    }

    [Fact]
    public void Title_upper_boundary_is_120_characters()
    {
        Assert.False(CreateErrors(ValidNewWork(b => b["title"] = new string('a', 120))).ContainsKey("title"));
        Assert.Equal("Başlık en fazla 120 karakter olabilir.",
            CreateErrors(ValidNewWork(b => b["title"] = new string('a', 121)))["title"]);
    }

    [Fact]
    public void Description_boundaries_are_10_and_2000_characters()
    {
        Assert.Equal("Açıklama en az 10 karakter olmalıdır.",
            CreateErrors(ValidNewWork(b => b["description"] = new string('a', 9)))["description"]);
        Assert.False(CreateErrors(ValidNewWork(b => b["description"] = new string('a', 10))).ContainsKey("description"));
        Assert.False(CreateErrors(ValidNewWork(b => b["description"] = new string('a', 2000))).ContainsKey("description"));
        Assert.Equal("Açıklama en fazla 2000 karakter olabilir.",
            CreateErrors(ValidNewWork(b => b["description"] = new string('a', 2001)))["description"]);
        Assert.Equal("Açıklama zorunludur.", CreateErrors(ValidNewWork(b => b.Remove("description")))["description"]);
    }

    [Fact]
    public void Missing_or_unknown_values_produce_turkish_field_errors()
    {
        var errors = CreateErrors(new JsonObject
        {
            ["title"] = "Geçerli başlık",
            ["description"] = "Yeterince uzun açıklama",
            ["priority"] = "Acil",
            ["status"] = "Bilinmiyor",
        });

        Assert.Equal("Bir proje seçin.", errors["projectId"]);
        Assert.Equal("Talep türünü seçin.", errors["type"]);
        Assert.Equal("Geçersiz öncelik.", errors["priority"]);
        Assert.Equal("Geçersiz durum.", errors["status"]);
        Assert.Equal("Geçersiz talep türü.", CreateErrors(ValidNewWork(b => b["type"] = "bug"))["type"]);
        Assert.Equal("Öncelik seçin.", CreateErrors(ValidNewWork(b => b.Remove("priority")))["priority"]);
        Assert.Equal("Başlık metin olmalıdır.", CreateErrors(ValidNewWork(b => b["title"] = 42))["title"]);
    }

    [Fact]
    public void Requester_and_detail_texts_have_server_side_limits()
    {
        Assert.False(CreateErrors(ValidNewWork(b => b["requester"] = new string('a', 120))).ContainsKey("requester"));
        Assert.Equal("Talep sahibi en fazla 120 karakter olabilir.",
            CreateErrors(ValidNewWork(b => b["requester"] = new string('a', 121)))["requester"]);

        var ok = CreateErrors(ValidNewWork(b => b["details"] = new JsonObject { ["businessGoal"] = new string('a', 2000) }));
        Assert.Empty(ok);
        var tooLong = CreateErrors(ValidNewWork(b => b["details"] = new JsonObject { ["businessGoal"] = new string('a', 2001) }));
        Assert.Equal("Bu alan en fazla 2000 karakter olabilir.", tooLong["details.businessGoal"]);
    }

    [Fact]
    public void Change_request_details_validate_impact_level_and_default_it()
    {
        var input = RequestRules.FromCreate(ValidNewWork(b =>
        {
            b["type"] = "change";
            b["details"] = new JsonObject { ["affectedSystem"] = "Portal", ["unknown"] = "yok sayılır" };
        }));
        Assert.Empty(RequestRules.Validate(input.Values, input.Errors));
        Assert.Equal("Portal", (string?)input.Values.Details["affectedSystem"]);
        Assert.Equal("Orta", (string?)input.Values.Details["impactLevel"]);
        Assert.False(input.Values.Details.ContainsKey("unknown"));

        var bad = CreateErrors(ValidNewWork(b =>
        {
            b["type"] = "change";
            b["details"] = new JsonObject { ["impactLevel"] = "Kritik" };
        }));
        Assert.Equal("Geçersiz etki düzeyi.", bad["details.impactLevel"]);
    }

    [Theory]
    [InlineData("2026-11-25T00:00:00.000Z", true)]
    [InlineData("2026-11-25", true)]
    [InlineData("2026-11-25T10:30:00+03:00", true)]
    [InlineData("25.11.2026", false)]
    [InlineData("yarın", false)]
    [InlineData("2026-13-40", false)]
    public void Due_date_must_be_an_iso_date(string dueDate, bool valid)
    {
        var errors = CreateErrors(ValidNewWork(b => b["dueDate"] = dueDate));
        Assert.Equal(!valid, errors.ContainsKey("dueDate"));
    }

    [Fact]
    public void Due_date_is_stored_in_utc_with_millisecond_precision()
    {
        var input = RequestRules.FromCreate(ValidNewWork(b => b["dueDate"] = "2026-11-25T10:30:00.1234567+03:00"));
        Assert.Equal(new DateTimeOffset(2026, 11, 25, 7, 30, 0, 123, TimeSpan.Zero), input.Values.DueDate);
    }

    [Fact]
    public void Patch_changes_only_sent_fields_and_keeps_details()
    {
        var current = ExistingChangeRequest();
        var input = RequestRules.FromPatch(current, new JsonObject { ["title"] = "Yeni başlık metni" });

        Assert.Empty(RequestRules.Validate(input.Values, input.Errors));
        Assert.Equal("Yeni başlık metni", input.Values.Title);
        Assert.Equal(current.Description, input.Values.Description);
        Assert.Equal(current.Status, input.Values.Status);
        Assert.Equal(current.DueDate, input.Values.DueDate);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(current.Details), input.Values.Details));
    }

    [Fact]
    public void Patch_type_change_resets_details_to_empty_defaults()
    {
        var toNew = RequestRules.FromPatch(ExistingChangeRequest(), new JsonObject { ["type"] = "new" });
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"businessGoal":"","targetUsers":"","expectedBenefit":""}"""), toNew.Values.Details));

        var newWork = ExistingChangeRequest();
        newWork.Type = "new";
        newWork.Details = """{"businessGoal":"x","targetUsers":"y","expectedBenefit":"z"}""";
        var toChange = RequestRules.FromPatch(newWork, new JsonObject { ["type"] = "change" });
        Assert.True(JsonNode.DeepEquals(
            JsonNode.Parse("""{"affectedSystem":"","currentBehavior":"","desiredBehavior":"","changeReason":"","impactLevel":"Orta"}"""),
            toChange.Values.Details));
    }

    [Fact]
    public void Patch_null_due_date_removes_it_but_null_elsewhere_is_an_error()
    {
        var cleared = RequestRules.FromPatch(ExistingChangeRequest(), new JsonObject { ["dueDate"] = null });
        Assert.Null(cleared.Values.DueDate);
        Assert.Empty(cleared.Errors);

        var nulled = RequestRules.FromPatch(ExistingChangeRequest(), new JsonObject { ["title"] = null, ["status"] = null });
        Assert.Equal("Başlık boş olamaz.", nulled.Errors["title"]);
        Assert.Equal("Durum boş olamaz.", nulled.Errors["status"]);
    }

    [Fact]
    public void Patch_ignores_details_and_identity_fields()
    {
        var current = ExistingChangeRequest();
        var input = RequestRules.FromPatch(current, new JsonObject
        {
            ["details"] = new JsonObject { ["affectedSystem"] = "Başka" },
            ["code"] = "TLP-999",
        });
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(current.Details), input.Values.Details));
    }

    [Fact]
    public void Status_body_accepts_known_status_only()
    {
        Assert.Empty(RequestRules.FromStatus(new JsonObject { ["status"] = "Testte" }).Errors);
        Assert.Equal("Geçersiz durum.", RequestRules.FromStatus(new JsonObject { ["status"] = "Bitti" }).Errors["status"]);
        Assert.Equal("Durum seçin.", RequestRules.FromStatus([]).Errors["status"]);
        Assert.Equal("Durum boş olamaz.", RequestRules.FromStatus(new JsonObject { ["status"] = null }).Errors["status"]);
    }

    [Theory]
    [InlineData(new string[0], "TLP-001")]
    [InlineData(new[] { "TLP-001", "TLP-007", "TLP-003" }, "TLP-008")]
    [InlineData(new[] { "TLP-999" }, "TLP-1000")]
    [InlineData(new[] { "TLP-012", "BUG-500", "TLP-x" }, "TLP-013")]
    public void Next_code_is_highest_number_plus_one_zero_padded(string[] codes, string expected)
    {
        Assert.Equal(expected, RequestRules.NextCode(codes));
    }

    [Fact]
    public void Apply_trims_texts_and_sets_updated_at()
    {
        var request = ExistingChangeRequest();
        var input = RequestRules.FromPatch(request, new JsonObject
        {
            ["title"] = "  Kırpılacak başlık  ",
            ["requester"] = "  Birim  ",
        });
        var now = new DateTimeOffset(2026, 12, 7, 10, 0, 0, TimeSpan.Zero);

        RequestRules.ApplyTo(request, input.Values, now);

        Assert.Equal("Kırpılacak başlık", request.Title);
        Assert.Equal("Birim", request.Requester);
        Assert.Equal(now, request.UpdatedAt);
        Assert.Equal("TLP-002", request.Code);
    }

    [Fact]
    public void Now_is_truncated_to_milliseconds()
    {
        var clock = new FixedClock(new DateTimeOffset(2026, 12, 7, 10, 0, 0, TimeSpan.Zero).AddTicks(1_234_567));
        Assert.Equal(new DateTimeOffset(2026, 12, 7, 10, 0, 0, 123, TimeSpan.Zero), RequestRules.Now(clock));
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
