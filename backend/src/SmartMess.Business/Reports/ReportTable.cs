namespace SmartMess.Business.Reports;

public enum ReportColumnType { Text, Date, Number, Money }

public record ReportColumn(string Label, ReportColumnType Type);

/// <summary>Cells are string, DateOnly, decimal or null.</summary>
public record ReportTable(IReadOnlyList<ReportColumn> Columns, IReadOnlyList<object?[]> Rows, object?[] Totals)
{
    public string Title { get; init; } = "";
    public string Subtitle { get; init; } = "";
    public string MessName { get; init; } = "";
    public string Currency { get; init; } = "";
}
