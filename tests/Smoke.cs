using System;
using System.Text;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
namespace PyGrove {
    public sealed partial class Window {
        readonly string smokeRun=Guid.NewGuid().ToString("N");
        async Task Downloaded(string extension,string token){
            string file=Path.Combine(profile,"export-"+smokeRun+extension);
            for(int i=0;i<60;i++){
                try{
                    if(File.Exists(file)&&File.ReadAllText(file,Encoding.UTF8).Contains(token))return;
                }catch(IOException){}
                await Task.Delay(100);
            }
            throw new Exception("Could not verify "+extension+" export.");
        }
        async Task WaitFor(string js){
            for(int i=0;i<300;i++){
                if (await web.ExecuteScriptAsync("Boolean("+js+")")=="true")return;
                await Task.Delay(100);
            }
            string body=await web.ExecuteScriptAsync("document.body.innerText.slice(0,2000)");
            throw new Exception(js+"\n"+body);
        }
        async Task Snap(string name) {
            await Task.Delay(350);
            using(var stream=File.Create(name+".png"))await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
        }
        const string button="(t)=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===t)";
        async Task ClickText(string text) {
            string query="("+button+")('"+text+"')";
            await WaitFor(query);
            await web.ExecuteScriptAsync(query+".click()");
            await Task.Delay(140);
        }
        async Task Route(string route,string selector){
            await web.ExecuteScriptAsync("location.hash="+json.Serialize(route));
            await Task.Delay(180);
            await WaitFor("location.hash==='#"+route+"' && document.querySelector('"+selector+"')");
        }
        async Task RunLesson(int id,string expected){
            await Route("lesson/"+id,".cm-content");
            await ClickText("运行");
            await WaitFor("document.querySelector('.console')?.innerText.includes('运行成功')");
            await WaitFor("document.querySelector('.console')?.innerText.includes("+json.Serialize(expected)+")");
        }
        async Task Smoke() {
            await WaitFor("document.querySelector('.hero')");
            await WaitFor("document.querySelector('.hero')?.innerText.includes('你好，Python！')");
            await Snap("native-home");
            await ClickText("开始学习");
            await ClickText("运行");
            await WaitFor("document.querySelector('.console')?.innerText.includes('运行成功')");
            await WaitFor("document.querySelector('.console')?.innerText.includes('我是小松')");
            await web.ExecuteScriptAsync("document.querySelector('.walk-head>.btn').click()");
            await WaitFor("document.querySelector('.walk-dialog[open] .lit')");
            await ClickText("下一步");
            await WaitFor("document.querySelector('.walk-detail')?.innerText.includes('输出问候')");
            await web.ExecuteScriptAsync("document.querySelector('.walk-dialog .tool').click()");
            await web.ExecuteScriptAsync("document.querySelector('button[title=\"导出 main.py\"]').click()");
            await Downloaded(".py","你好，Python！");
            await Route("settings",".preferences");
            await ClickText("导出进度");
            await Downloaded(".json","PyGrove");
            await RunLesson(44,"饼,芝麻 6");
            await WaitFor("document.querySelector('.produced')?.innerText.includes('orders.csv')");
            await RunLesson(55,"北站 8");
            await RunLesson(60,"拒绝重复");
            await Route("lesson/49",".cm-content");
            await ClickText("逐步运行");
            await WaitFor("document.querySelector('.trace-dialog[open] .lit')");
            await ClickText("下一步");
            await WaitFor("document.querySelector('.step-controls input').value==='2'");
            await Snap("native-trace");
            await web.ExecuteScriptAsync("document.querySelector('.trace-dialog .tool').click()");
            await Route("code/60-04",".statement");
            await ClickText("提交测试");
            await WaitFor("document.querySelector('.toast')?.innerText.includes('TODO')");
            await web.ExecuteScriptAsync("document.querySelector('.idea summary').click()");
            await ClickText("查看参考解法");
            await WaitFor("document.querySelector('dialog .code-block')?.textContent.includes('IntegrityError')");
            await web.ExecuteScriptAsync("(()=>{const k='pygrove.learning.v1',p=JSON.parse(localStorage.getItem(k));p.notes['1']='第一课笔记';p.drafts['60-04']=document.querySelector('dialog .code-block').textContent;p.drafts.free='x = 0\\nprint(7 / x)';localStorage.setItem(k,JSON.stringify(p))})()");
            web.Reload();
            await Task.Delay(600);
            await WaitFor("document.querySelector('.cm-content')?.innerText.includes('UPDATE book')");
            await ClickText("提交测试");
            await WaitFor("document.querySelector('.console')?.innerText.includes('全部通过')");
            await WaitFor("document.querySelectorAll('.case-list button.good').length===8");
            await Snap("native-judge");
            await web.ExecuteScriptAsync("document.querySelectorAll('.case-list button')[2].click()");
            await WaitFor("document.querySelector('.case-replay')?.innerText.includes('用例 3')");
            await web.ExecuteScriptAsync("document.querySelector('.case-replay').click()");
            await WaitFor("document.querySelector('.stdin')?.value.includes('borrow Z')");
            await ClickText("运行");
            await WaitFor("document.querySelector('.console')?.innerText.includes('DENIED')");
            await Route("play",".sandbox");
            await ClickText("运行");
            await WaitFor("document.querySelector('.console')?.innerText.includes('ZeroDivisionError')");
            await WaitFor("document.querySelector('.error-location')?.innerText.includes('第 2 行')");
            await web.ExecuteScriptAsync("document.querySelector('.error-location').click()");
            await WaitFor("document.activeElement.classList.contains('cm-content')");
            await Route("notes",".journal");
            await ClickText("导出全部笔记");
            await Downloaded(".md","第一课笔记");
            await Route("home",".goal-info");
            await WaitFor("document.querySelector('.goal-info b')?.innerText==='1'");
            File.WriteAllText("smoke-ok.txt","WebView2, bundled CPython, UTF-8, CSV, async, SQLite, stepper, live trace, .py/.json/.md export, draft reload, all eight final-project tests, replay, error navigation and statistics passed.",Encoding.UTF8);
            Close();
        }
    }
}
