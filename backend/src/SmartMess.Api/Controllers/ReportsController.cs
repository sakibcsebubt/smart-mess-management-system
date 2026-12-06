using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Common;
using SmartMess.Business.Reports;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

public enum ReportFormat { Json, Pdf, Xlsx }

[ApiController, Route("api/reports")]
public class ReportsController(ReportService reports, MessContext mess) : ControllerBase
{
    [HttpGet]
    public IReadOnlyList<ReportInfo> List() => ReportService.List();

    [HttpGet("{key}")]
    [ProducesResponseType<ReportTable>(200)]
    public async Task<IActionResult> Get(string key, [FromQuery] ReportQuery query, ReportFormat format = ReportFormat.Json) =>
        await RenderAsync(await reports.BuildAsync(key, query), key, format);

    /// <summary>Members may download their own statement.</summary>
    [HttpGet("statement/{month}/{memberId:int}"), MembersAllowed]
    [ProducesResponseType<ReportTable>(200)]
    public async Task<IActionResult> Statement(string month, int memberId, ReportFormat format = ReportFormat.Pdf) =>
        await RenderAsync(await reports.StatementAsync(month, memberId), $"statement-{month}", format);

    private async Task<IActionResult> RenderAsync(ReportTable table, string name, ReportFormat format) => format switch
    {
        ReportFormat.Pdf => File(ReportExporter.ToPdf(table, await mess.TodayAsync()), "application/pdf", $"{name}.pdf"),
        ReportFormat.Xlsx => File(ReportExporter.ToExcel(table), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"{name}.xlsx"),
        _ => Ok(table),
    };
}
