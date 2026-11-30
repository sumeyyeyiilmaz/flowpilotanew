using System.Globalization;
using System.Text.Json;
using FlowPilot.Api.Infrastructure;

namespace FlowPilot.UnitTests;

public sealed class IsoDateTimeOffsetConverterTests
{
    private static readonly JsonSerializerOptions Options = new() { Converters = { new IsoDateTimeOffsetConverter() } };

    [Fact]
    public void Writes_utc_time_like_javascript_toISOString()
    {
        var value = new DateTimeOffset(2026, 8, 4, 0, 0, 0, TimeSpan.Zero);

        Assert.Equal("\"2026-08-04T00:00:00.000Z\"", JsonSerializer.Serialize(value, Options));
    }

    [Fact]
    public void Converts_non_utc_offsets_to_utc_with_milliseconds()
    {
        // İstanbul 03:30:00.123 (+03:00) → UTC 00:30:00.123
        var value = new DateTimeOffset(2026, 11, 28, 3, 30, 0, 123, TimeSpan.FromHours(3));

        Assert.Equal("\"2026-11-28T00:30:00.123Z\"", JsonSerializer.Serialize(value, Options));
    }

    [Fact]
    public void Output_does_not_depend_on_current_culture()
    {
        var previous = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("tr-TR");
            var value = new DateTimeOffset(2026, 8, 4, 0, 0, 0, TimeSpan.Zero);

            Assert.Equal("\"2026-08-04T00:00:00.000Z\"", JsonSerializer.Serialize(value, Options));
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }
    }

    [Fact]
    public void Reads_back_the_same_instant()
    {
        var value = JsonSerializer.Deserialize<DateTimeOffset>("\"2026-08-04T00:00:00.000Z\"", Options);

        Assert.Equal(new DateTimeOffset(2026, 8, 4, 0, 0, 0, TimeSpan.Zero), value);
    }
}
