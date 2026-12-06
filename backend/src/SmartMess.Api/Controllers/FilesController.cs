using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/files")]
public class FilesController(FileService files) : ControllerBase
{
    [HttpPost, RequestSizeLimit(FileService.MaxBytes + 100_000)]
    public async Task<FileDto> Upload(IFormFile file)
    {
        await using var stream = file.OpenReadStream();
        return await files.SaveAsync(stream, file.FileName, file.Length);
    }

    [HttpGet("{id:guid}"), MembersAllowed]
    public async Task<FileStreamResult> Get(Guid id)
    {
        var (content, type) = await files.OpenAsync(id);
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.CacheControl = "private, max-age=86400";
        return File(content, type);
    }
}
