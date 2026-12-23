"""PyGrove's CPython entry point. Each submission lives in its own Web Worker."""
import ast
import dis
import inspect
import io
import json
import os
import sys
import time
import traceback
import types
from itertools import islice

_SOURCE = "main.py"
_LIMIT = 32768


class _OutputLimit(BaseException):
    pass


class _Capture(io.StringIO):
    encoding = "utf-8"

    def write(self, value):
        room = _LIMIT - self.tell()
        if len(value) > room:
            super().write(value[:max(0, room)])
            raise _OutputLimit()
        return super().write(value)


def _clip(value, limit=108):
    return value if len(value) <= limit else value[:limit-1] + "…"


def _show(value, depth=0):
    """Bound the preview without invoking a learner's custom __repr__."""
    cls = type(value)
    if cls is int and value.bit_length() > 300:
        return f"<整数 · {value.bit_length()} 位二进制>"
    if cls in (str, bytes):
        return _clip(repr(value[:104])) + ("…" if len(value) > 104 else "")
    if cls in (type(None), bool, int, float, complex, range):
        return _clip(repr(value))
    if cls in (dict, list, set, tuple, frozenset):
        if depth >= 2:
            return "…"
        if cls is dict:
            pieces = [_show(k, depth+1)+": "+_show(v, depth+1) for k,v in islice(value.items(), 7)]
            left, right = "{", "}"
        else:
            if cls in (set, frozenset) and not value:
                return cls.__name__+"()"
            pieces = [_show(x, depth+1) for x in islice(value, 7)]
            left, right = {list:("[","]"), tuple:("(", ",)" if len(value)==1 else ")")}.get(cls,("{","}"))
        if len(value) > 7:
            pieces.append("…")
        return _clip(left + ", ".join(pieces) + right)
    if cls is types.FunctionType:
        return _clip("def "+value.__name__+"(…)")
    if cls is type:
        return _clip("class "+value.__name__)
    if depth==0 and getattr(cls, "__module__", "")=="__main__":
        try:
            return _clip(cls.__name__+_show(object.__getattribute__(value, "__dict__"), 1))
        except BaseException:
            pass
    return "<"+_clip(cls.__name__)+">"


class _Recorder:
    def __init__(self, stream):
        self.stream = stream
        self.frames = []
        self.cut = False
        self.budget = 235000

    def step(self, frame, event, arg):
        if frame.f_code.co_filename != _SOURCE or self.cut:
            return None
        if event not in ("line", "return", "exception"):
            return self.step
        if event == "exception" and arg[0] in (StopIteration, GeneratorExit):
            return self.step
        if len(self.frames) >= 240 or self.budget <= 0:
            self.cut = True
            sys.settrace(None)
            return None
        try:
            stack = []
            cur = frame
            while cur is not None and len(stack)<6:
                if cur.f_code.co_filename==_SOURCE:
                    stack.append(_clip(cur.f_code.co_name, 40))
                cur=cur.f_back
            rows = []
            for k, v in frame.f_locals.copy().items():
                if not isinstance(k,str) or k.startswith("__") or isinstance(v,types.ModuleType):
                    continue
                rows.append([_clip(k,48),_clip(type(v).__name__,40),_show(v)])
                if len(rows)>=16:
                    break
            note = ""
            if event=="return":
                # CPython reports generators and suspended coroutines through the
                # return hook as well. Keep suspension distinct from a real exit.
                opcode=dis.opname[frame.f_code.co_code[frame.f_lasti]] if frame.f_lasti>=0 else ""
                if opcode.startswith("YIELD"):
                    if frame.f_code.co_flags & inspect.CO_COROUTINE:
                        event="await"
                    else:
                        event="yield"
                        note=_show(arg)
                elif not opcode.startswith("RETURN") and arg is None:
                    event="unwind"
                elif frame.f_code.co_name != "<module>":
                    note=_show(arg)
            if event=="exception":
                note = arg[0].__name__
            data=dict(line=max(1,frame.f_lineno or 1),event=event,stack=stack[::-1],values=rows,
                      output=self.stream.getvalue()[-420:],note=note)
            self.budget-=len(str(data))
            self.frames.append(data)
        except BaseException:
            self.cut=True
        return self.step


def _exception(err):
    kind=type(err).__name__
    if isinstance(err,SyntaxError):
        return dict(syntax=True,line=err.lineno or 1,column=err.offset or 1,kind=kind,
                    issue=_clip(kind+": "+str(err.msg),1800))
    tb=err.__traceback__
    row=0
    calls=[]
    while tb:
        if tb.tb_frame.f_code.co_filename==_SOURCE:
            row=tb.tb_lineno
            calls.append("第 "+str(row)+" 行 · "+tb.tb_frame.f_code.co_name)
        tb=tb.tb_next
    try:
        message="".join(traceback.format_exception_only(err)).strip()
    except BaseException:
        message=kind
    return dict(kind=kind,line=row,column=1,issue=_clip(message,1800),chain=calls[-6:])


def _files():
    out=[]
    for name in sorted(islice(os.listdir('.'), 128)):
        if name.startswith(".") or os.path.islink(name) or not os.path.isfile(name):
            continue
        size=os.path.getsize(name)
        text=None
        try:
            if size<=32000:
                with open(name,encoding='utf-8') as f:
                    data=f.read()
                    if "\0" not in data:
                        text=data
        except (OSError, UnicodeError):
            pass
        out.append(dict(name=name,size=size,text=text))
        if len(out)>=6:
            break
    return out


_count = 0
async def _run(raw):
    global _count
    args=json.loads(raw)
    source=args["source"]
    data=args["input"].replace("\r\n","\n")
    if data and not data.endswith("\n"):
        data+="\n"
    _count+=1
    previous=(sys.stdin,sys.stdout,sys.stderr,sys.modules.get("__main__"),sys.argv,os.getcwd(),sys.gettrace())
    base="/home/pyodide/attempt_"+str(_count)
    os.makedirs(base,exist_ok=True)
    module=types.ModuleType("__main__")
    module.__file__=_SOURCE
    output,errors=_Capture(),_Capture()
    tracer=_Recorder(output)
    result={"exit":0,"issue":"","stdout":"","stderr":"","files":[]}
    before=time.monotonic()
    try:
        os.chdir(base)
        for item in args.get("files",[]):
            name=item["name"]
            if name and name==os.path.basename(name) and not name.startswith(".") and name!=_SOURCE:
                with open(name,"w",encoding="utf-8") as f:
                    f.write(item["text"])
        sys.stdin=io.TextIOWrapper(io.BytesIO(data.encode("utf-8")),encoding="utf-8")
        sys.stdout=output
        sys.stderr=errors
        sys.modules["__main__"]=module
        sys.argv=[_SOURCE]
        program=compile(source,_SOURCE,"exec",flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT,dont_inherit=True)
        if args.get("trace"):
            sys.settrace(tracer.step)
        value=eval(program,module.__dict__)
        if inspect.isawaitable(value):
            await value
    except _OutputLimit:
        result.update(exit=1,kind="OutputLimit",issue="输出超过 32,768 个字符。请检查循环和打印内容。")
    except SystemExit as err:
        if err.code not in (0,None):
            result.update(exit=1,kind="SystemExit",issue="程序主动退出，退出信息为 "+_clip(str(err.code),320))
    except BaseException as err:
        result.update(exit=1,**_exception(err))
    finally:
        sys.settrace(previous[6])
        sys.stdin,sys.stdout,sys.stderr,sys.modules["__main__"],sys.argv=previous[:5]
        os.chdir(base)
        if args.get("inspect"):
            result["files"]=_files()
        os.chdir(previous[5])
    result.update(stdout=output.getvalue() if not output.closed else "",
                  stderr=errors.getvalue() if not errors.closed else "",
                  ms=max(1, round(1000*(time.monotonic()-before))),
                  frames=tracer.frames,cut=tracer.cut)
    return json.dumps(result)

_run
