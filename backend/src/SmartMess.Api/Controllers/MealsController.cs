using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/meals")]
public class MealsController(MealService meals) : ControllerBase
{
    [HttpGet("day")]
    public Task<MealDayDto> Day(DateOnly? date) => meals.GetDayAsync(date);

    [HttpPut("day")]
    public Task<MealDayDto> SaveDay(SaveMealDayRequest request) => meals.SaveDayAsync(request);

    [HttpGet("month"), MembersAllowed]
    public Task<MealMonthDto> Month(string? month, int? memberId) => meals.GetMonthAsync(month, memberId);
}
