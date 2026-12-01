using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
// Static GET/HEAD server bound to loopback only. No file upload or modification.
public sealed class DetectiveTeacherServer {
    private readonly string root;
    private TcpListener listener;
    private volatile bool running;
    public DetectiveTeacherServer(string directory) { root=Path.GetFullPath(directory); }
    public void Start() {
        listener=new TcpListener(IPAddress.Loopback,8080); listener.Start(32); running=true;
        new Thread(Accept){IsBackground=true}.Start();
    }
    public void Stop() { running=false; if(listener!=null) listener.Stop(); }
    private void Accept() {
        while(running) { try { TcpClient client=listener.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(delegate { Serve(client); }); } catch(SocketException) { if(!running)return; } catch(ObjectDisposedException) {return;} }
    }
    private static string Mime(string file) {
        switch(Path.GetExtension(file).ToLowerInvariant()) {
            case ".html": return "text/html; charset=utf-8"; case ".js": case ".mjs": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8"; case ".json": return "application/json"; case ".png": return "image/png"; case ".webp": return "image/webp";
            case ".jpg": case ".jpeg": return "image/jpeg"; case ".svg": return "image/svg+xml"; case ".mp3": return "audio/mpeg"; case ".ogg": return "audio/ogg"; case ".wav": return "audio/wav"; case ".wasm": return "application/wasm"; default: return "application/octet-stream";
        }
    }
    private static void Header(Stream s,int code,string reason,string mime,long len) {
        byte[] h=Encoding.ASCII.GetBytes("HTTP/1.1 "+code+" "+reason+"\r\nContent-Type: "+mime+"\r\nContent-Length: "+len+"\r\nConnection: close\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n\r\n"); s.Write(h,0,h.Length);
    }
    private void Serve(TcpClient client) {
        using(client) { try {
            client.ReceiveTimeout=5000; client.SendTimeout=15000;
            using(NetworkStream stream=client.GetStream()) {
                byte[] req=new byte[16384]; int count=0; bool end=false;
                while(count<req.Length) { int b=stream.ReadByte(); if(b<0)return; req[count++]=(byte)b; if(count>=4&&req[count-4]==13&&req[count-3]==10&&req[count-2]==13&&req[count-1]==10){end=true;break;} }
                if(!end){Header(stream,400,"Bad Request","text/plain",0);return;}
                string[] lines=Encoding.ASCII.GetString(req,0,count).Split(new[]{"\r\n"},StringSplitOptions.None); string[] first=lines[0].Split(' ');
                if(first.Length!=3||(first[0]!="GET"&&first[0]!="HEAD")){Header(stream,405,"Method Not Allowed","text/plain",0);return;}
                // Deny non-local Host values to reduce DNS rebinding exposure.
                bool hostOk=false; foreach(string line in lines) if(line.StartsWith("Host:",StringComparison.OrdinalIgnoreCase)){string host=line.Substring(5).Trim();hostOk=host=="localhost:8080"||host=="127.0.0.1:8080";break;}
                if(!hostOk){Header(stream,403,"Forbidden","text/plain",0);return;}
                string rel=Uri.UnescapeDataString(first[1].Split('?')[0]); if(rel=="/")rel="/index.html";
                if(!rel.StartsWith("/")||rel.Contains("\\")||rel.Contains(":")||rel.Contains("..")){Header(stream,403,"Forbidden","text/plain",0);return;}
                rel=rel.Substring(1);
                bool allowed=rel=="index.html"||rel=="style.css"||rel=="atlas.json"||rel=="training-data.json"||rel.StartsWith("js/")||rel.StartsWith("assets/")||rel.StartsWith("models/")||rel.StartsWith("vendor/");
                if(!allowed){Header(stream,404,"Not Found","text/plain",0);return;}
                string file=Path.GetFullPath(Path.Combine(root,rel)); if(!file.StartsWith(root.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!File.Exists(file)){Header(stream,404,"Not Found","text/plain",0);return;}
                using(FileStream input=File.OpenRead(file)){Header(stream,200,"OK",Mime(file),input.Length);if(first[0]=="GET")input.CopyTo(stream);}
            }
        } catch(IOException) {} catch(SocketException) {} catch(Exception) {} }
    }
}
