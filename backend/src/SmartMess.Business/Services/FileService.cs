using Microsoft.Extensions.Configuration;
using SmartMess.Business.Common;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public record FileDto(Guid Id, string FileName);

/// <summary>Receipts and photos. Content is stored on disk under a random name.</summary>
public class FileService(MessDbContext db, ICurrentUser user, TimeProvider time, IConfiguration config)
{
    public const int MaxBytes = 5 * 1024 * 1024;

    private string Folder => Path.GetFullPath(config["Files:Path"] is { Length: > 0 } path ? path : "App_Data/files");

    public async Task<FileDto> SaveAsync(Stream content, string fileName, long length)
    {
        if (length is <= 0 or > MaxBytes) throw AppException.Invalid("The file must be smaller than 5 MB.");
        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer);
        var bytes = buffer.ToArray();
        var type = DetectType(bytes) ?? throw AppException.Invalid("Upload a JPG, PNG, WebP or PDF file.");

        var name = Path.GetFileName(fileName);
        var file = new StoredFile
        {
            Id = Guid.NewGuid(),
            FileName = name.Length > 200 ? name[^200..] : name,
            ContentType = type,
            Size = bytes.Length,
            CreatedAt = time.GetUtcNow(),
            CreatedById = user.Id,
        };
        Directory.CreateDirectory(Folder);
        await File.WriteAllBytesAsync(PathOf(file.Id), bytes);
        db.StoredFiles.Add(file);
        await db.SaveChangesAsync();
        return new FileDto(file.Id, file.FileName);
    }

    public async Task<(Stream Content, string ContentType)> OpenAsync(Guid id)
    {
        var file = await db.StoredFiles.FindAsync(id);
        if (file is null || !File.Exists(PathOf(id))) throw AppException.NotFound("The file");
        return (File.OpenRead(PathOf(id)), file.ContentType);
    }

    public async Task EnsureExistsAsync(Guid? id)
    {
        if (id is { } value && await db.StoredFiles.FindAsync(value) is null) throw AppException.Invalid("The attached file was not found.");
    }

    private string PathOf(Guid id) => Path.Combine(Folder, id.ToString("N"));

    /// <summary>Trusts the content, not the name or the browser.</summary>
    private static string? DetectType(ReadOnlySpan<byte> b) =>
        b.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg"
        : b.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? "image/png"
        : b.Length > 12 && b.StartsWith("RIFF"u8) && b[8..].StartsWith("WEBP"u8) ? "image/webp"
        : b.StartsWith("%PDF-"u8) ? "application/pdf"
        : null;
}
