namespace SelectTools.Web.Models;

/// <summary>
/// JSON 仓储要求的最小实体约束：必须有字符串主键。
/// </summary>
public interface IEntity
{
    string Id { get; set; }
}
