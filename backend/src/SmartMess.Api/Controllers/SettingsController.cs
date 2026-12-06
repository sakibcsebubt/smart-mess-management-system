using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/settings")]
public class SettingsController(SettingsService settings) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<SetupDto> Get() => settings.GetAsync();

    [HttpPut]
    public Task<SetupDto> Update(SettingsDto request) => settings.UpdateAsync(request);

    [HttpPost("categories")]
    public Task<CategoryDto> AddCategory(CategoryRequest request) => settings.SaveCategoryAsync(null, request);

    [HttpPut("categories/{id:int}")]
    public Task<CategoryDto> UpdateCategory(int id, CategoryRequest request) => settings.SaveCategoryAsync(id, request);

    [HttpPost("meal-types")]
    public Task<MealTypeDto> AddMealType(MealTypeRequest request) => settings.SaveMealTypeAsync(null, request);

    [HttpPut("meal-types/{id:int}")]
    public Task<MealTypeDto> UpdateMealType(int id, MealTypeRequest request) => settings.SaveMealTypeAsync(id, request);
}
