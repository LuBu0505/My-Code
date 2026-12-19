using Microsoft.AspNetCore.Mvc;
using TimeCapsule.Models;
using TimeCapsule.Services;

namespace TimeCapsule.Controllers;

[ApiController]
[Route("api/settings")]
public class SettingsController : ControllerBase
{
    private readonly JsonDataService _dataService;

    public SettingsController(JsonDataService dataService)
    {
        _dataService = dataService;
    }

    /// <summary>
    /// 获取设置
    /// </summary>
    [HttpGet]
    public ActionResult<AppSettings> GetSettings()
    {
        return Ok(_dataService.GetSettings());
    }

    /// <summary>
    /// 更新设置
    /// </summary>
    [HttpPut]
    public ActionResult<AppSettings> UpdateSettings([FromBody] AppSettings settings)
    {
        var updated = _dataService.UpdateSettings(settings);
        Console.WriteLine($"⚙️ 设置已更新: 家乡={updated.HometownName}, 主题={updated.Theme}");
        return Ok(updated);
    }
}
