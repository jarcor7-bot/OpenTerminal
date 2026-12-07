// Compile-check stand-ins for the parts of Frosty's API the plugin uses.
// Used only by checks/compile-check.sh; real builds reference FrostyCore.dll
// and FrostySdk.dll from your Frosty folder (see build.ps1).
using System;
using System.Threading;
namespace FrostySdk.Interfaces { public interface ILogger { void Log(string text, params object[] vars); } }
namespace Frosty.Core {
    public enum PluginManagerType { Editor, ModManager }
    public abstract class ExecutionAction {
        public virtual Action<FrostySdk.Interfaces.ILogger, PluginManagerType, CancellationToken> PreLaunchAction { get { return null; } }
        public virtual Action<FrostySdk.Interfaces.ILogger, PluginManagerType, CancellationToken> PostLaunchAction { get { return null; } }
    }
}
namespace Frosty.Core.Attributes {
    [AttributeUsage(AttributeTargets.Assembly, AllowMultiple = true)] public sealed class RegisterExecutionActionAttribute : Attribute { public RegisterExecutionActionAttribute(Type type) { } }
    [AttributeUsage(AttributeTargets.Assembly)] public sealed class PluginVersionAttribute : Attribute { public PluginVersionAttribute(string v) { } }
    [AttributeUsage(AttributeTargets.Assembly)] public sealed class PluginAuthorAttribute : Attribute { public PluginAuthorAttribute(string v) { } }
    [AttributeUsage(AttributeTargets.Assembly)] public sealed class PluginDisplayNameAttribute : Attribute { public PluginDisplayNameAttribute(string v) { } }
}
