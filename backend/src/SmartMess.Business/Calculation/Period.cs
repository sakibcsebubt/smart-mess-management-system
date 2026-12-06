using System.Globalization;

namespace SmartMess.Business.Calculation;

/// <summary>An accounting month. The key is yyyyMM and the text form is "yyyy-MM".</summary>
public readonly record struct Period(int Key) : IComparable<Period>
{
    public int Year => Key / 100;
    public int Month => Key % 100;

    public Period Next => Month == 12 ? Of(Year + 1, 1) : Of(Year, Month + 1);
    public Period Previous => Month == 1 ? Of(Year - 1, 12) : Of(Year, Month - 1);

    public static Period Of(int year, int month) => new(year * 100 + month);

    /// <summary>The month a date belongs to. With start day 5, 4 December still belongs to November.</summary>
    public static Period FromDate(DateOnly date, int startDay)
    {
        var period = Of(date.Year, date.Month);
        return date.Day >= startDay ? period : period.Previous;
    }

    public static bool TryParse(string? text, out Period period)
    {
        period = default;
        if (!DateOnly.TryParseExact(text + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) || date.Year is < 2000 or > 2100)
            return false;
        period = Of(date.Year, date.Month);
        return true;
    }

    public DateOnly Start(int startDay) => new(Year, Month, startDay);
    public DateOnly End(int startDay) => Next.Start(startDay).AddDays(-1);

    public int CompareTo(Period other) => Key.CompareTo(other.Key);
    public static bool operator <(Period a, Period b) => a.Key < b.Key;
    public static bool operator >(Period a, Period b) => a.Key > b.Key;
    public static bool operator <=(Period a, Period b) => a.Key <= b.Key;
    public static bool operator >=(Period a, Period b) => a.Key >= b.Key;

    public override string ToString() => $"{Year:D4}-{Month:D2}";
    public string Label => new DateOnly(Year, Month, 1).ToString("MMMM yyyy", CultureInfo.InvariantCulture);
}
