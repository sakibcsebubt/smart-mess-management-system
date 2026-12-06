using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/bazar")]
public class BazarController(BazarService bazar) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<BazarListDto> List([FromQuery] BazarQuery query) => bazar.ListAsync(query);

    [HttpGet("{id:int}"), MembersAllowed]
    public Task<BazarDto> Get(int id) => bazar.GetAsync(id);

    [HttpPost]
    public Task<BazarDto> Create(BazarRequest request) => bazar.CreateAsync(request);

    [HttpPut("{id:int}")]
    public Task<BazarDto> Update(int id, BazarRequest request) => bazar.UpdateAsync(id, request);

    [HttpDelete("{id:int}")]
    public Task Delete(int id, string? reason) => bazar.DeleteAsync(id, reason);
}
