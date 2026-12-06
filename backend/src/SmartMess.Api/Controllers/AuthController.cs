using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(AuthService auth) : ControllerBase
{
    [HttpPost("login"), AllowAnonymous]
    public Task<LoginResponse> Login(LoginRequest request) => auth.LoginAsync(request);

    [HttpGet("me"), MembersAllowed]
    public Task<UserDto> Me() => auth.MeAsync();

    [HttpPost("change-password"), MembersAllowed]
    public Task<LoginResponse> ChangePassword(ChangePasswordRequest request) => auth.ChangePasswordAsync(request);
}
