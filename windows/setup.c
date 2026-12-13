// Windows x64, per-user, fully offline. Rerun to repair or uninstall.
typedef unsigned short W;
typedef unsigned int U;
typedef void *P;
extern int MessageBoxW(P,const W*,const W*,U);
extern int SHGetFolderPathW(P,int,P,U,W*);
extern int CreateDirectoryW(const W*,P), DeleteFileW(const W*), RemoveDirectoryW(const W*);
extern int WriteFile(P,const void*,U,U*,P), CloseHandle(P), MoveFileExW(const W*,const W*,U);
extern U GetFileAttributesW(const W*);
extern P CreateFileW(const W*,U,U,P,U,U,P);
extern W* lstrcpyW(W*,const W*), *lstrcatW(W*,const W*);
extern long long ShellExecuteW(P,P,const W*,P,P,int);
extern void ExitProcess(U);
extern int CoInitialize(P), CoCreateInstance(const U*,P,U,const U*,P*);
extern void CoUninitialize(void);
extern const char payload[],payloadEnd[];
W dir[512],dest[512],tmp[512],desk[512],menu[512];
const U cls[]={0x21401,0,0xc0,0x46000000}, iid[]={0x214f9,0,0xc0,0x46000000},persist[]={0x10b,0,0xc0,0x46000000};
#define TITLE L"耀斑 · 逐日  1.0.0"
#define LINK L"\\耀斑 · 逐日.lnk"
typedef int (*Method)(P,...);
#define call(obj,i,...) ((*(Method**)(obj))[i](obj,##__VA_ARGS__))
static int shortcuts(void){
 P link=0,file=0;int ok=0;
 if(CoInitialize(0)<0)return 0;
 if(CoCreateInstance(cls,0,1,iid,&link)>=0){
  if(call(link,20,dest)>=0 && call(link,0,persist,&file)>=0){
   ok=call(file,6,desk,1)>=0 && call(file,6,menu,1)>=0;
   call(file,2);
  }
  call(link,2);
 }
 CoUninitialize();return ok;
}
static int setup(void){
 if(SHGetFolderPathW(0,28,0,0,dir)||SHGetFolderPathW(0,16,0,0,desk)||SHGetFolderPathW(0,2,0,0,menu))return 1;
 lstrcatW(dir,L"\\PhainonFlare");lstrcatW(desk,LINK);lstrcatW(menu,LINK);
 lstrcatW(lstrcpyW(dest,dir),L"\\Flare.html");lstrcatW(lstrcpyW(tmp,dir),L"\\Flare.tmp");
 if(GetFileAttributesW(dest)!=~0u){
  int r=MessageBoxW(0,L"已安装《耀斑 · 逐日》。\n\n是　更新或修复游戏\n否　卸载游戏\n取消　退出",TITLE,35);
  if(r==7){
   if(MessageBoxW(0,L"删除游戏文件和快捷方式？浏览器中的存档将保留。",TITLE,0x124)!=6)return 0;
   if(!DeleteFileW(dest))return 1;
   DeleteFileW(desk);DeleteFileW(menu);RemoveDirectoryW(dir);
   MessageBoxW(0,L"游戏已卸载。",TITLE,64);return 0;
  }
  if(r!=6)return 0;
 }else if(MessageBoxW(0,L"安装白厄第一人称同人游戏《耀斑 · 逐日》？\n\n将安装到当前用户的本地应用目录，并在桌面和开始菜单创建快捷方式。\n请使用支持 WebGL 2 的默认浏览器。再次运行此程序可卸载。",TITLE,0x21)!=1)return 0;
 CreateDirectoryW(dir,0);
 P f=CreateFileW(tmp,0x40000000u,0,0,2,128,0);if(f==(P)-1)return 1;
 U size=(U)(payloadEnd-payload),written=0;
 int ok=WriteFile(f,payload,size,&written,0);CloseHandle(f);
 if(!ok||written!=size||!MoveFileExW(tmp,dest,9)){DeleteFileW(tmp);return 1;}
 if(!shortcuts()) {MessageBoxW(0,L"游戏已安装，但快捷方式创建不完整。请打开安装目录中的 Flare.html。",TITLE,48); ShellExecuteW(0,0,dir,0,0,1);}
 else if(MessageBoxW(0,L"安装完成。现在启动游戏？",TITLE,68)==6)ShellExecuteW(0,0,dest,0,0,1);
 return 0;
}
void start(void){int err=setup();if(err)MessageBoxW(0,L"安装或卸载失败。请检查目录写入权限和磁盘空间。",TITLE,16); ExitProcess(err);}
