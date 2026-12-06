using System.Globalization;
using System.Reflection;
using ClosedXML.Excel;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace SmartMess.Business.Reports;

public static class ReportExporter
{
    private const string BengaliFont = "Noto Sans Bengali";

    static ReportExporter()
    {
        QuestPDF.Settings.License = LicenseType.Community;
        QuestPDF.Settings.CheckIfAllTextGlyphsAreAvailable = false;
        using var font = Assembly.GetExecutingAssembly().GetManifestResourceStream("NotoSansBengali.ttf")!;
        FontManager.RegisterFontWithCustomName(BengaliFont, font);
    }

    public static byte[] ToExcel(ReportTable table)
    {
        using var book = new XLWorkbook();
        var sheet = book.AddWorksheet("Report");
        sheet.Cell(1, 1).SetValue($"{table.MessName}: {table.Title}").Style.Font.SetBold().Font.SetFontSize(14);
        sheet.Cell(2, 1).SetValue($"{table.Subtitle} (amounts in {table.Currency})");

        const int head = 4;
        for (var c = 0; c < table.Columns.Count; c++) sheet.Cell(head, c + 1).SetValue(table.Columns[c].Label);
        sheet.Range(head, 1, head, table.Columns.Count).Style.Font.SetBold().Fill.SetBackgroundColor(XLColor.FromHtml("#E6EFEA"));
        for (var r = 0; r < table.Rows.Count; r++) Fill(head + 1 + r, table.Rows[r]);
        var last = head + 1 + table.Rows.Count;
        Fill(last, table.Totals);
        sheet.Range(last, 1, last, table.Columns.Count).Style.Font.SetBold().Border.SetTopBorder(XLBorderStyleValues.Thin);

        for (var c = 0; c < table.Columns.Count; c++)
            sheet.Column(c + 1).Width = Math.Clamp(table.Rows.Select(row => Format(row[c], table.Columns[c].Type).Length).Append(table.Columns[c].Label.Length).Append(10).Max() + 3, 10, 45);
        sheet.SheetView.FreezeRows(head);

        using var stream = new MemoryStream();
        book.SaveAs(stream);
        return stream.ToArray();

        void Fill(int row, object?[] cells)
        {
            for (var c = 0; c < cells.Length; c++)
            {
                var cell = sheet.Cell(row, c + 1);
                switch (cells[c])
                {
                    case decimal number:
                        cell.SetValue(number).Style.NumberFormat.Format = table.Columns[c].Type == ReportColumnType.Money ? "#,##0.00" : "0.###";
                        break;
                    case DateOnly date:
                        cell.SetValue(date.ToDateTime(TimeOnly.MinValue)).Style.DateFormat.Format = "dd mmm yyyy";
                        break;
                    case string text:
                        cell.SetValue(text); // Stored as text, never as a formula.
                        break;
                }
            }
        }
    }

    public static byte[] ToPdf(ReportTable table, DateOnly printedOn) => Document.Create(document => document.Page(page =>
    {
        page.Size(table.Columns.Count > 6 ? PageSizes.A4.Landscape() : PageSizes.A4);
        page.Margin(32);
        page.DefaultTextStyle(x => x.FontSize(9).FontFamily(Fonts.Lato, BengaliFont));
        page.Header().PaddingBottom(14).Column(column =>
        {
            column.Item().Text(table.MessName).FontSize(10).FontColor("#4B5F55");
            column.Item().Text(table.Title).FontSize(18).Bold();
            column.Item().Text($"{table.Subtitle}. Amounts in {table.Currency}.").FontColor("#4B5F55");
        });
        page.Content().Table(grid =>
        {
            grid.ColumnsDefinition(columns =>
            {
                foreach (var column in table.Columns) columns.RelativeColumn(column.Type == ReportColumnType.Text ? 1.6f : 1.1f);
            });
            grid.Header(header =>
            {
                foreach (var column in table.Columns)
                    Align(header.Cell().Background("#E6EFEA").Padding(5), column).Text(column.Label).SemiBold();
            });
            foreach (var row in table.Rows)
                for (var c = 0; c < row.Length; c++)
                    Align(grid.Cell().BorderBottom(0.5f).BorderColor("#D5DDD8").Padding(5), table.Columns[c]).Text(Format(row[c], table.Columns[c].Type));
            for (var c = 0; c < table.Totals.Length; c++)
                Align(grid.Cell().BorderTop(1).Padding(5), table.Columns[c]).Text(Format(table.Totals[c], table.Columns[c].Type)).Bold();
        });
        page.Footer().Row(row =>
        {
            row.RelativeItem().Text($"Printed on {printedOn:d MMM yyyy}").FontColor("#4B5F55");
            row.RelativeItem().AlignRight().Text(text => { text.CurrentPageNumber(); text.Span(" / "); text.TotalPages(); });
        });
    })).GeneratePdf();

    private static IContainer Align(IContainer cell, ReportColumn column) =>
        column.Type is ReportColumnType.Number or ReportColumnType.Money ? cell.AlignRight() : cell;

    private static string Format(object? value, ReportColumnType type) => value switch
    {
        null => "",
        DateOnly date => date.ToString("d MMM yyyy", CultureInfo.InvariantCulture),
        decimal number => number.ToString(type == ReportColumnType.Money ? "#,0.00" : "0.###", CultureInfo.InvariantCulture),
        _ => value.ToString()!,
    };
}
