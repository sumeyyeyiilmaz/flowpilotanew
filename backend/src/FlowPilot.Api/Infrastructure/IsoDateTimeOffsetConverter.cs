using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FlowPilot.Api.Infrastructure;

/// <summary>
/// Tarihleri JavaScript <c>Date.prototype.toISOString()</c> çıktısıyla birebir aynı biçimde yazar:
/// <c>yyyy-MM-ddTHH:mm:ss.fffZ</c> (her zaman UTC). Frontend'in <c>ISODateString</c> alanlarıyla
/// metin olarak eşleşir (spec 0002, AC-4).
/// </summary>
public sealed class IsoDateTimeOffsetConverter : JsonConverter<DateTimeOffset>
{
    private const string Format = "yyyy-MM-dd'T'HH:mm:ss.fff'Z'";

    public override DateTimeOffset Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        DateTimeOffset.Parse(reader.GetString()!, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal);

    public override void Write(Utf8JsonWriter writer, DateTimeOffset value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.UtcDateTime.ToString(Format, CultureInfo.InvariantCulture));
}
