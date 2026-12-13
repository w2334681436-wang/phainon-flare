package cn.phainon.flare;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Integrity and family check for a manually selected complete offline page.
 * A digest detects corruption, not authorship. Approval stays in the native UI. */
final class Edition {
    static final int LIMIT = 64 * 1024 * 1024;
    private static final Pattern TRAILER = Pattern.compile("<!--FLARE-SOLAR/([1-9][0-9]{0,8})/([a-f0-9]{64})-->\\n\\z");
    final int version;
    final String sha;
    private Edition(int version, String sha) { this.version=version; this.sha=sha; }

    static void copy(InputStream in, OutputStream out) throws IOException {
        int size=0, n;
        byte[] block=new byte[65536];
        while((n=in.read(block))!=-1) {
            if(n>LIMIT-size) throw new IOException("文件超过 64 MB");
            size+=n;
            out.write(block,0,n);
        }
    }

    static String hex(byte[] in) {
        StringBuilder s=new StringBuilder(in.length*2);
        for(byte b:in) s.append(Character.forDigit((b>>>4)&15,16)).append(Character.forDigit(b&15,16));
        return s.toString();
    }

    static Edition verify(File source, int installed) throws Exception {
        long size=source.length();
        if(size<128 || size>LIMIT) throw new IOException("请选择完整的离线网页");
        byte[] tail=new byte[128];
        try(RandomAccessFile f=new RandomAccessFile(source,"r")){
            if(!"<!doctype html>".equalsIgnoreCase(readHeader(f))) throw new IOException("无法识别网页");
            f.seek(size-tail.length);
            f.readFully(tail);
        }
        Matcher m=TRAILER.matcher(new String(tail,StandardCharsets.ISO_8859_1));
        if(!m.find())throw new IOException("请选择逐日 2.3 系列以后的完整离线网页");
        int code=Integer.parseInt(m.group(1));
        MessageDigest payload=MessageDigest.getInstance("SHA-256"), all=MessageDigest.getInstance("SHA-256");
        try(InputStream f=new FileInputStream(source)){
            byte[] buf=new byte[65536];
            long remain=size-68;
            int n;
            while((n=f.read(buf))!=-1){
                all.update(buf,0,n);
                if(remain>0)payload.update(buf,0,(int)Math.min(remain,n));
                remain-=n;
            }
            if(remain!=-68 || !hex(payload.digest()).equals(m.group(2)))throw new IOException("内容校验不通过，请重新下载");
        }
        if(code<=installed)throw new IOException("请选择比当前版本更新的离线网页");
        return new Edition(code,hex(all.digest()));
    }
    private static String readHeader(RandomAccessFile f) throws IOException {
        byte[] head=new byte[15];
        f.readFully(head);
        return new String(head,StandardCharsets.US_ASCII);
    }
}
