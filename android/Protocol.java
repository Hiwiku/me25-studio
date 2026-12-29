package io.github.hiwiku.me25;

import java.util.Arrays;
import java.io.IOException;

final class Protocol {
    static final int TEMP = 120;
    static final byte[] ID = {(byte)240,126,16,6,1,(byte)247};

    static byte[] message(int index, byte[] patch) {
        if (index < 0 || index > TEMP) throw new IllegalArgumentException();
        if (patch != null && (patch.length != 128 || (index >= 60 && index != TEMP)))
            throw new IllegalArgumentException("Только USER и TEMP");
        byte[] data = patch == null ? new byte[]{0,0,0,127} : patch;
        byte[] m = Arrays.copyOf(new byte[]{(byte)240,65,16,0,0,69,
            (byte)(patch == null ? 17 : 18),127,
            (byte)(index == TEMP ? 127 : index < 60 ? 0 : index/10-5),
            (byte)(index == TEMP ? 0 : index < 60 ? index : index%10),0}, data.length+13);
        System.arraycopy(data,0,m,11,data.length);
        int sum=0;
        for(int i=7;i<m.length-2;i++){
            if(m[i]<0) throw new IllegalArgumentException("Некорректный MIDI-байт");
            sum+=m[i];
        }
        m[m.length-2]=(byte)(-sum & 127);
        m[m.length-1]=(byte)247;
        return m;
    }

    static byte[] decode(int index, byte[] reply) throws IOException {
        if(reply.length!=141) throw new IOException("Неполный ответ ME-25");
        byte[] request=message(index,null);
        int sum=0;
        for(int i=0;i<140;i++){
            if(i<11 && reply[i]!=(i==6?18:request[i])) throw new IOException("Неверный адрес ответа");
            if(i>=7){
                if(reply[i]<0) throw new IOException("Ошибка MIDI");
                sum+=reply[i];
            }
        }
        if((sum&127)!=0 || reply[140]!=(byte)247) throw new IOException("Ошибка контрольной суммы");
        return Arrays.copyOfRange(reply,11,139);
    }

    static byte[] packets(byte[] m){
        byte[] data=new byte[(m.length+2)/3*4];
        for(int i=0,j=0;i<m.length;i+=3,j+=4){
            int left=m.length-i;
            data[j]=(byte)(left>3?4:4+left);
            System.arraycopy(m,i,data,j+1,Math.min(3,left));
        }
        return data;
    }
}
