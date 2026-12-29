package io.github.hiwiku.me25;

import android.hardware.usb.*;
import android.os.SystemClock;
import java.io.*;
import java.util.Arrays;

/** One connection, confined to the editor's single USB worker. */
final class Pedal implements Closeable {
    private UsbDeviceConnection conn;
    private UsbInterface midi;
    private UsbEndpoint in,out;

    void open(UsbManager manager, UsbDevice device) throws IOException {
        close();
        conn=manager.openDevice(device);
        if(conn==null) throw new IOException("Нет доступа к USB");
        try {
            for(int i=0;i<device.getInterfaceCount();i++){
                UsbInterface candidate=device.getInterface(i);
                int type=candidate.getInterfaceClass();
                if(!(type==1 && candidate.getInterfaceSubclass()==3 || type==255)) continue;
                in=out=null;
                for(int j=0;j<candidate.getEndpointCount();j++){
                    UsbEndpoint ep=candidate.getEndpoint(j);
                    if(ep.getType()!=UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
                    if(ep.getDirection()==UsbConstants.USB_DIR_IN) in=ep; else out=ep;
                }
                if(in!=null && out!=null && conn.claimInterface(candidate,true)){
                    midi=candidate;
                    break;
                }
            }
            if(midi==null) throw new IOException("Интерфейс USB MIDI не найден");
            send(Protocol.ID);
            byte[] id=receive();
            if(!Arrays.equals(Arrays.copyOf(id,10),new byte[]{(byte)240,126,16,6,2,65,69,2,0,0}))
                throw new IOException("Устройство не подтверждено как ME-25");
        } catch(IOException | RuntimeException e){close();throw e;}
    }

    private void send(byte[] m) throws IOException {
        if(conn==null) throw new IOException("Подключи ME-25 по USB");
        byte[] packets=Protocol.packets(m);
        if(conn.bulkTransfer(out,packets,packets.length,800)!=packets.length)
            throw new IOException("Ошибка отправки по USB");
    }

    private byte[] receive() throws IOException {
        byte[] packet=new byte[Math.max(256,in.getMaxPacketSize())];
        ByteArrayOutputStream result=new ByteArrayOutputStream();
        long end=SystemClock.elapsedRealtime()+1600;
        while(SystemClock.elapsedRealtime()<end){
            int n=conn.bulkTransfer(in,packet,packet.length,120);
            for(int i=0;i+3<n;i+=4){
                int cin=packet[i]&255;
                if(cin<4 || cin>7) continue;
                if(packet[i+1]==(byte)240) result.reset();
                result.write(packet,i+1,cin==4?3:cin-4);
                if(result.size()>256) throw new IOException("Слишком длинный ответ");
                if(cin!=4) return result.toByteArray();
            }
        }
        throw new IOException("ME-25 не ответил. Проверь питание и OTG");
    }

    byte[] read(int slot) throws IOException {
        send(Protocol.message(slot,null));
        return Protocol.decode(slot,receive());
    }

    void write(int slot, byte[] data) throws IOException {
        send(Protocol.message(slot,data));
        SystemClock.sleep(80);
        if(!Arrays.equals(read(slot),data)) throw new IOException("Проверка записи не прошла");
    }

    public void close(){
        if(conn!=null){
            if(midi!=null) conn.releaseInterface(midi);
            conn.close();
        }
        midi=null;
        conn=null;
    }
}
