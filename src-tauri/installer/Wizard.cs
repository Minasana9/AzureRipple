using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media.Imaging;
using Forms = System.Windows.Forms;

internal sealed class Wizard
{
    private readonly Window window;
    private readonly string setup;
    private readonly string version;
    private string destination;
    private string existingVersion;
    private bool installing;
    private bool installed;

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            var wizard = new Wizard(args[0], args[1]);
            new Application().Run(wizard.window);
            return wizard.installed ? 0 : 1;
        }
        catch (Exception error)
        {
            Trace.WriteLine(error);
            return 2; // Let NSIS use its built-in interface.
        }
    }

    private static Stream Resource(string name)
    {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
    }

    private T Find<T>(string name) where T : FrameworkElement
    {
        return (T)window.FindName(name);
    }

    private Wizard(string setupPath, string initialDirectory)
    {
        setup = setupPath;
        version = FileVersionInfo.GetVersionInfo(setup).ProductVersion;
        using (var markup = Resource("Window.xaml"))
            window = (Window)XamlReader.Load(markup);
        window.MaxWidth = SystemParameters.WorkArea.Width;
        window.MaxHeight = SystemParameters.WorkArea.Height;
        using (var artwork = Resource("welcome.jpg"))
        {
            var source = BitmapFrame.Create(artwork, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
            Find<Image>("Logo").Source = new CroppedBitmap(source, new Int32Rect(870, 369, 166, 166));
            Find<Image>("Lineup").Source = new CroppedBitmap(source, new Int32Rect(310, 676, 1684, 415));
        }
        Find<TextBlock>("Subtitle").Text = "让心爱的桌面玩偶陪伴你的每一天 · v" + version;
        destination = initialDirectory;
        UpdateDestination();
        if (existingVersion != null)
            Find<Button>("Browse").Visibility = Visibility.Collapsed;

        Find<Button>("Minimize").Click += delegate { window.WindowState = WindowState.Minimized; };
        Find<Button>("Close").Click += delegate { window.Close(); };
        window.MouseLeftButtonDown += delegate { if (Mouse.LeftButton == MouseButtonState.Pressed) window.DragMove(); };
        window.Closing += delegate(object sender, CancelEventArgs e) { e.Cancel = installing; };
        Find<Button>("License").Click += delegate
        {
            using (var reader = new StreamReader(Resource("License.txt")))
                MessageBox.Show(window, reader.ReadToEnd(), "TwicePal 软件许可");
        };
        var agree = Find<CheckBox>("Agree");
        agree.Checked += delegate { Find<Button>("Install").IsEnabled = true; };
        agree.Unchecked += delegate { Find<Button>("Install").IsEnabled = false; };
        Find<Button>("Browse").Click += delegate { ChooseFolder(); };
        Find<Button>("Install").Click += async delegate { await Install(); };
        Find<Button>("Open").Click += delegate { OpenApplication(); };
    }

    private string ApplicationPath { get { return Path.Combine(destination, "TwicePal.exe"); } }

    private void UpdateDestination()
    {
        existingVersion = File.Exists(ApplicationPath) ? FileVersionInfo.GetVersionInfo(ApplicationPath).ProductVersion : null;
        var label = Find<TextBlock>("Destination");
        label.Text = "安装位置  " + destination;
        label.ToolTip = destination;
        Find<Button>("Install").Content = existingVersion == null ? "一键安装" : "覆盖安装";
        Find<TextBlock>("Notice").Text = existingVersion == null ? "" :
            "检测到已安装 v" + existingVersion + "，将直接覆盖此目录。";
    }

    private void ChooseFolder()
    {
        using (var picker = new Forms.FolderBrowserDialog())
        {
            picker.Description = "请选择安装位置，TwicePal 文件夹会自动创建。";
            picker.ShowNewFolderButton = false;
            if (picker.ShowDialog(new WindowOwner(window)) != Forms.DialogResult.OK) return;
            var folder = new DirectoryInfo(picker.SelectedPath);
            destination = String.Equals(folder.Name, "TwicePal", StringComparison.OrdinalIgnoreCase)
                ? folder.FullName : Path.Combine(folder.FullName, "TwicePal");
            UpdateDestination();
        }
    }

    private sealed class WindowOwner : Forms.IWin32Window
    {
        public IntPtr Handle { get; private set; }
        public WindowOwner(Window window) { Handle = new System.Windows.Interop.WindowInteropHelper(window).Handle; }
    }

    private async Task Install()
    {
        if (installing || installed) return;
        var lastVersion = existingVersion;
        UpdateDestination();
        if (existingVersion != lastVersion) return;
        installing = true;
        Find<Button>("Close").IsEnabled = false;
        Find<StackPanel>("Welcome").Visibility = Visibility.Collapsed;
        Find<StackPanel>("Running").Visibility = Visibility.Visible;
        Find<TextBlock>("Status").Text = existingVersion == null ? "正在安装桌面宠物和音效…" : "正在覆盖原安装目录…";
        try
        {
            // NSIS /D= consumes the remaining command line, including spaces.
            var flags = existingVersion == null ? "/S" : "/S /UPDATE";
            var info = new ProcessStartInfo(setup, flags + " /D=" + destination) { UseShellExecute = false };
            var code = await Task.Run(delegate
            {
                using (var child = Process.Start(info))
                {
                    child.WaitForExit();
                    return child.ExitCode;
                }
            });
            if (code != 0 || !File.Exists(ApplicationPath) ||
                FileVersionInfo.GetVersionInfo(ApplicationPath).ProductVersion != version)
                throw new IOException("未能确认安装完成。请检查安装目录，关闭正在运行的 TwicePal 后重试。");
            installed = true;
            Find<StackPanel>("Done").Visibility = Visibility.Visible;
            Find<Button>("Open").Focus();
        }
        catch (Exception error)
        {
            Find<StackPanel>("Welcome").Visibility = Visibility.Visible;
            Find<TextBlock>("Notice").Text = error.Message;
        }
        finally
        {
            installing = false;
            Find<StackPanel>("Running").Visibility = Visibility.Collapsed;
            Find<Button>("Close").IsEnabled = true;
        }
    }

    private void OpenApplication()
    {
        try
        {
            using (Process.Start(new ProcessStartInfo(ApplicationPath) { WorkingDirectory = destination, UseShellExecute = false })) { }
            window.Close();
        }
        catch (Exception error)
        {
            MessageBox.Show(window, error.Message, "无法打开 TwicePal");
        }
    }
}
