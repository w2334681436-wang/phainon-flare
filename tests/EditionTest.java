package cn.phainon.flare;
import java.io.*;
import java.security.MessageDigest;
import java.nio.file.*;
import java.util.Arrays;
import java.nio.charset.StandardCharsets;
public final class EditionTest {
    static void rejected(File f,int v)throws Exception{
        try{Edition.verify(f,v);}catch(IOException bad){System.out.println("Rejected: "+bad.getMessage());return;}
        throw new AssertionError("Unexpected import");
    }
    public static void main(String[] args)throws Exception{
        File game=new File(args[0]);
        int version=Integer.parseInt(args[1]);
        Edition edition=Edition.verify(game,version-1);
        if(edition.version!=version)throw new AssertionError();
        byte[] doc=Files.readAllBytes(game.toPath());
        if(!Edition.hex(MessageDigest.getInstance("SHA-256").digest(doc)).equals(edition.sha))throw new AssertionError();
        rejected(game,version);
        rejected(game,version+1);
        Path p=Files.createTempFile("fixture",".html");
        try{
            Files.write(p,Arrays.copyOf(doc,doc.length-7));rejected(p.toFile(),version-1);
            doc[100]^=42;
            Files.write(p,doc);rejected(p.toFile(),version-1);
            doc[100]^=42;
            doc[doc.length-70]^=1;
            Files.write(p,doc);rejected(p.toFile(),version-1);
            doc[doc.length-70]^=1;
            doc[doc.length-81]^=1;
            Files.write(p,doc);rejected(p.toFile(),version-1);
            try(RandomAccessFile f=new RandomAccessFile(p.toFile(),"rw")){f.setLength(Edition.LIMIT+1);}
            rejected(p.toFile(),version-1);
            byte[] newer=("<!doctype html>"+new String(new char[70]).replace((char)0,' ')+"<!--FLARE-SOLAR/"+(version+1)+"/").getBytes(StandardCharsets.US_ASCII);
            String end=Edition.hex(MessageDigest.getInstance("SHA-256").digest(newer))+"-->\n";
            try(OutputStream out=Files.newOutputStream(p)){
                Edition.copy(new ByteArrayInputStream(newer),out);
                out.write(end.getBytes(StandardCharsets.US_ASCII));
            }
            if(Edition.verify(p.toFile(),version).version!=version+1)throw new AssertionError();
        }finally{Files.deleteIfExists(p);}
        System.out.println("PASS byte validation, newer portable content, version, length, checksum, product and downgrade guards");
    }
}
