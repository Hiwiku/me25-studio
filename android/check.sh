#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/Check.java" <<'JAVA'
package io.github.hiwiku.me25;
import java.util.Arrays;
import java.io.IOException;
public class Check {
    public static void main(String[] args) throws Exception {
        byte[] patch=new byte[128];
        for(int i=0;i<128;i++)patch[i]=(byte)i;
        for(int i=0;i<=120;i++){
            System.out.write(Protocol.message(i,null));
            if(i>=60 && i<120){
                try {Protocol.message(i,patch);throw new AssertionError();}
                catch(IllegalArgumentException expected){}
                continue;
            }
            byte[] reply=Protocol.message(i,patch);
            System.out.write(reply);
            if(!Arrays.equals(Protocol.decode(i,reply),patch))throw new AssertionError();
            byte[] packets=Protocol.packets(reply);
            for(int j=0;j<reply.length;j++)
                if(packets[4*(j/3)+1+j%3]!=reply[j])throw new AssertionError();
            if(packets[packets.length-4]!=7)throw new AssertionError();
            reply[55]^=1;
            try {Protocol.decode(i,reply);throw new AssertionError();}
            catch(IOException expected){}
        }
        System.out.flush();
    }
}
JAVA
javac -d "$tmp" android/Protocol.java "$tmp/Check.java"
java -cp "$tmp" io.github.hiwiku.me25.Check > "$tmp/messages"
python3 - "$tmp/messages" <<'PY'
from app.protocol import build_read,build_write,slot_address,TEMP_ADDR
import sys
with open(sys.argv[1],"rb") as stream:
    for i in range(121):
        addr=TEMP_ADDR if i==120 else slot_address(i//10+1,i%10+1)
        assert stream.read(17)==build_read(addr),i
        if i<60 or i==120:
            assert stream.read(141)==build_write(addr,bytes(range(128))),i
    assert not stream.read()
print("121 reads, 61 writes, library write guard and checksum tests passed")
PY
