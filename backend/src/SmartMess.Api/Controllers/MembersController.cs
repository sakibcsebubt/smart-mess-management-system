using Microsoft.AspNetCore.Mvc;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/members")]
public class MembersController(MemberService members) : ControllerBase
{
    [HttpGet]
    public Task<List<MemberDto>> List() => members.ListAsync();

    [HttpGet("{id:int}")]
    public Task<MemberDto> Get(int id) => members.GetAsync(id);

    [HttpPost]
    public Task<MemberDto> Create(CreateMemberRequest request) => members.CreateAsync(request);

    [HttpPut("{id:int}")]
    public Task<MemberDto> Update(int id, UpdateMemberRequest request) => members.UpdateAsync(id, request);

    [HttpPost("{id:int}/deactivate")]
    public Task<MemberDto> Deactivate(int id, DeactivateMemberRequest request) => members.DeactivateAsync(id, request);

    [HttpPost("{id:int}/activate")]
    public Task<MemberDto> Activate(int id) => members.ActivateAsync(id);

    [HttpPost("{id:int}/reset-password")]
    public Task ResetPassword(int id, ResetPasswordRequest request) => members.ResetPasswordAsync(id, request);
}
