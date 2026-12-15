package cn.phainon.flare;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.widget.Toast;
import java.io.*;
import android.app.Activity;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.view.Gravity;

public final class TheatreActivity extends Activity {
    private static final String GAME = "https://appassets.androidplatform.net/flare/index.html";
    private WebView web;
    private FrameLayout stage;
    private boolean paused, recovered;

    private static final int CHOOSE = 712;
    private int bundled, active;
    private volatile File update;
    private boolean busy, waiting;
    private File patch(){
        return new File(getFilesDir(),"solar.html");
    }
    private void note(String text) {
        if(!isFinishing()&&!isDestroyed()) Toast.makeText(this,text,Toast.LENGTH_LONG).show();
    }
    private void startContent() {
        try { bundled=getPackageManager().getPackageInfo(getPackageName(),0).versionCode; }
        catch(Exception absent) { throw new IllegalStateException(absent); }
        active=bundled;
        final File file=patch();
        if(!file.isFile()){ launch();return; }
        new Thread(()->{
            try {
                final Edition ok=Edition.verify(file,bundled);
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing())return;
                    update=file; active=ok.version; launch();
                });
            }catch(Exception invalid){
                runOnUiThread(()->{
                    if(isDestroyed()||isFinishing())return;
                    note("本地更新已过期或损坏，正在使用内置版。");launch();
                });
            }
        },"solar-check").start();
    }
    private void restart(){
        if(web!=null){stage.removeView(web);web.destroy();web=null;}
        recovered=false;
        launch();
    }
    private void restore(){
        if(busy||waiting)return;
        if(!patch().isFile()){note("当前已是内置版。");return;}
        waiting=true;
        new AlertDialog.Builder(this).setTitle("还原内置版")
            .setMessage("移除已导入的离线网页，保留此应用的设置与存档。将重新进入主界面。")
            .setNegativeButton("取消",null)
            .setPositiveButton("还原",(d,i)->{
                if(!patch().delete()){note("还原失败，请重试。");return;}
                update=null;active=bundled;restart();
            }).setOnDismissListener(d->waiting=false).show();
    }
    @Override public boolean onKeyLongPress(int key, KeyEvent event) {
        if(key==KeyEvent.KEYCODE_VOLUME_UP&&patch().isFile()){
            restore();return true;
        }
        return super.onKeyLongPress(key,event);
    }
    @Override public boolean onKeyDown(int key, KeyEvent event) {
        if(key==KeyEvent.KEYCODE_VOLUME_UP&&patch().isFile()&&event.getRepeatCount()==0){
            event.startTracking();return true;
        }
        return super.onKeyDown(key,event);
    }
    private void choose(){
        if(busy||waiting)return;
        Intent it=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
        try{startActivityForResult(it,CHOOSE);}
        catch(ActivityNotFoundException missing){note("没有可用的系统文件选择器。");}
    }
    @Override public void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=CHOOSE||result!=RESULT_OK||data==null||data.getData()==null||busy)return;
        final Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){note("请使用系统文件选择器。");return;}
        busy=true;
        final int installed=active;
        new Thread(()->{
            File copy=null;
            try {
                copy=File.createTempFile("update-", ".tmp", getFilesDir());
                try(InputStream in=getContentResolver().openInputStream(uri);FileOutputStream out=new FileOutputStream(copy)){
                    if(in==null)throw new IOException();
                    Edition.copy(in,out);out.getFD().sync();
                }
                final Edition edition=Edition.verify(copy,installed);
                final File ok=copy;
                runOnUiThread(()->confirm(ok,edition));
            }catch(Exception e){
                if(copy!=null)copy.delete();
                final String msg=e.getMessage();
                runOnUiThread(()->{busy=false;note(msg!=null && msg.startsWith("请")?msg:"无法导入。请核对文件、版本和完整性。");});
            }
        },"solar-import").start();
    }
    private void confirm(File file,Edition edition) {
        if(isFinishing()||isDestroyed()){file.delete();return;}
        new AlertDialog.Builder(this)
            .setTitle("更新游戏内容  "+active+" → "+edition.version)
            .setMessage("只导入可信来源的完整离线网页。新网页会在本应用内运行并访问本地存档。请与发布者给出的 SHA-256 核对，文件自检无法证明来源。\n\n"+edition.sha+"\n\n更新后回到主界面。可通过设置或长按音量上键还原。")
            .setNegativeButton("取消",null)
            .setPositiveButton("确认导入",(d,i)->{
                if(!file.renameTo(patch())){note("无法写入更新，原版本仍可用。");return;}
                update=patch();active=edition.version;restart();
            }).setOnDismissListener(d->{busy=false;file.delete();}).show();
    }
    private InputStream openContent()throws IOException{
        File page=update;
        return page==null?getAssets().open("index.html"):new FileInputStream(page);
    }
    private static boolean isGame(String url){
        return GAME.equals(url)||(GAME+"#recover").equals(url);
    }
    // Some WebViews reject even a synthetic HTTPS origin before interception
    // when network loads are blocked. Use the same base origin in that case.
    private void fallback(WebView target) {
        new Thread(()->{
            try(InputStream in=openContent();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                Edition.copy(in,out);
                final String text=out.toString("UTF-8");
                runOnUiThread(()->{
                    if(target==web&&!isDestroyed())
                        target.loadDataWithBaseURL(recovered?GAME+"#recover":GAME,text,"text/html","UTF-8",null);
                });
            }catch(Exception bad){runOnUiThread(()->note("离线内容加载失败，请长按音量上键还原。"));}
        },"solar-offline").start();
    }


    private void immerse() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = w.getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            w.getDecorView().setSystemUiVisibility(5894);
        }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Some tablets and split-screen hosts ignore requested orientations.
        // Transform the entire child so Android inversely maps every pointer.
        stage = new FrameLayout(this) {
            @Override protected void onMeasure(int ws, int hs) {
                int w = MeasureSpec.getSize(ws), h = MeasureSpec.getSize(hs);
                setMeasuredDimension(w,h);
                for (int i=0;i<getChildCount();i++) {
                    getChildAt(i).measure(MeasureSpec.makeMeasureSpec(Math.max(w,h), MeasureSpec.EXACTLY),
                                          MeasureSpec.makeMeasureSpec(Math.min(w,h), MeasureSpec.EXACTLY));
                }
            }
            @Override protected void onLayout(boolean changed,int l,int t,int r,int b) {
                int w=r-l, h=b-t;
                for(int i=0;i<getChildCount();i++) {
                    View child=getChildAt(i);
                    child.setPivotX(0); child.setPivotY(0);
                    child.setRotation(h>w?90f:0f);
                    child.setTranslationX(h>w?w:0f);
                    child.layout(0,0,Math.max(w,h),Math.min(w,h));
                }
            }
        };
        stage.setBackgroundColor(0xff110f18);
        setContentView(stage);
        immerse();
        startContent();
    }

    // Relative mouse movement is delivered by Android, not absolute WebView
    // cursor coordinates. No mouse pointer can reach system navigation while captured.
    private final class MouseWebView extends WebView {
        private float dx,dy;
        private int buttons;
        private boolean queued,wanted;
        MouseWebView(){super(TheatreActivity.this);}
        void capture(boolean on){
            wanted=on;
            if(on&&hasWindowFocus()){requestFocus();requestPointerCapture();}
            else if(!on&&hasPointerCapture())releasePointerCapture();
        }
        @Override public void onPointerCaptureChange(boolean on){
            super.onPointerCaptureChange(on);
            dx=dy=0;buttons=0;queued=false;
            if(this==web)evaluateJavascript("window.flareMouseCapture&&window.flareMouseCapture("+on+")",null);
            if(on&&!wanted)releasePointerCapture();
        }
        private void flush(){
            queued=false;
            if(this!=web||!hasPointerCapture()){dx=dy=0;return;}
            float scale=getResources().getDisplayMetrics().density;
            float x=dx/scale,y=dy/scale;
            dx=dy=0;
            if(getRotation()==90f){float v=x;x=y;y=-v;}
            if(Float.isFinite(x)&&Float.isFinite(y))
                evaluateJavascript("window.flareMouseInput&&window.flareMouseInput("+x+","+y+","+buttons+")",null);
        }
        @Override public boolean onCapturedPointerEvent(MotionEvent e){
            if(!wanted||!hasPointerCapture())return true;
            final int action=e.getActionMasked();
            if(action==MotionEvent.ACTION_MOVE||action==MotionEvent.ACTION_HOVER_MOVE){
                for(int i=0;i<e.getHistorySize();i++){dx+=e.getHistoricalX(i);dy+=e.getHistoricalY(i);}
                dx+=e.getX();dy+=e.getY();
            }
            int next=e.getButtonState()&7;
            if(action==MotionEvent.ACTION_CANCEL)next=0;
            if(next!=buttons){flush();buttons=next;flush();}
            else if((dx!=0||dy!=0)&&!queued){queued=true;postOnAnimation(()->flush());}
            return true;
        }
    }
    public final class MouseBridge {
        private final MouseWebView view;
        MouseBridge(MouseWebView view){this.view=view;}
        @JavascriptInterface public void capture(boolean on){
            runOnUiThread(()->{if(view==web&&!paused&&!isFinishing())view.capture(on);});
        }
    }
    @SuppressLint("SetJavaScriptEnabled")
    private void launch() {
        stage.removeAllViews();
        MouseWebView v = new MouseWebView();web=v;
        v.setFocusable(true);v.setFocusableInTouchMode(true);
        v.addJavascriptInterface(new MouseBridge(v),"FlareMouse");
        v.setBackgroundColor(0xff110f18);
        v.setHorizontalScrollBarEnabled(false);
        v.setVerticalScrollBarEnabled(false);
        v.setOverScrollMode(View.OVER_SCROLL_NEVER);
        v.setLongClickable(false);
        v.setOnLongClickListener(new View.OnLongClickListener(){
            public boolean onLongClick(View view) {return true;}
        });
        WebSettings s = v.getSettings();
        s.setUserAgentString(s.getUserAgentString()+" FlareShell/1");
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setDomStorageEnabled(true);
        s.setBlockNetworkLoads(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);
        v.setWebChromeClient(new WebChromeClient());
        v.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String url=r.getUrl().toString();
                if(r.isForMainFrame()&&r.hasGesture()){
                    if("flare-update://choose".equals(url))choose();
                    if("flare-update://reset".equals(url))restore();
                }
                return !isGame(url);
            }
            private boolean retried;
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r){
                if(isGame(r.getUrl().toString())&&r.isForMainFrame()){
                    try{
                        WebResourceResponse res=new WebResourceResponse("text/html","UTF-8",openContent());
                        res.setResponseHeaders(java.util.Collections.singletonMap("Cache-Control","no-store"));
                        return res;
                    }catch(IOException missing){return null;}
                }
                String scheme=r.getUrl().getScheme();
                if("data".equals(scheme)||"blob".equals(scheme)) return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(!retried&&r.isForMainFrame()&&isGame(r.getUrl().toString())){
                    retried=true;fallback(v);
                }
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                stage.removeView(view);
                view.destroy();
                web = null;
                recovered = true;
                TextView msg = new TextView(TheatreActivity.this);
                msg.setText("画面已中断。轻触以流畅画质重启，可从最近的存档继续。");
                msg.setTextColor(0xffffe0a4);
                msg.setGravity(Gravity.CENTER);
                msg.setOnClickListener(new View.OnClickListener(){
                    public void onClick(View view) { launch(); }
                });
                stage.addView(msg);
                return true;
            }
        });
        stage.addView(v);
        v.requestFocus();
        v.loadUrl(recovered ? GAME+"#recover" : GAME);
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        immerse();
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immerse();
        else if(web instanceof MouseWebView)((MouseWebView)web).capture(false);
    }
    @Override public void onPause() {
        paused = true;
        if(web instanceof MouseWebView)((MouseWebView)web).capture(false);
        if (web != null) {
            web.evaluateJavascript("window.flarePause&&window.flarePause()",null);
            web.onPause();
        }
        super.onPause();
    }
    @Override public void onResume() {
        super.onResume();
        paused = false;
        if (web != null) { web.onResume(); web.evaluateJavascript("window.flareResume&&window.flareResume()",null); }
        immerse();
    }
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("!!(window.flareBack&&window.flareBack())",
            new android.webkit.ValueCallback<String>() {
                public void onReceiveValue(String result) { if (!paused && !"true".equals(result)) finish(); }
            });
    }
    @Override protected void onDestroy() {
        if (web != null) {
            stage.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
