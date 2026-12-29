package io.github.hiwiku.me25;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.hardware.usb.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.util.Base64;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

public final class Studio extends Activity {
    static final int PAPER=0xfff1f2ef, DIM=0xffb7bec4, ORANGE=0xffff985c, INK=0xff111315;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    final Pedal pedal=new Pedal();
    final Handler handler=new Handler(Looper.getMainLooper());
    SharedPreferences store;
    UsbManager usb;
    String permission;
    UsbDevice candidate;
    JSONObject schema;
    LinearLayout editor;
    TextView status;
    Switch live;
    byte[] raw;
    boolean busy,connected;
    boolean demo;
    android.graphics.drawable.GradientDrawable surface(int color,int edge){
        android.graphics.drawable.GradientDrawable g=new android.graphics.drawable.GradientDrawable();
        g.setColor(color);g.setCornerRadius(dp(10));g.setStroke(dp(1),edge);return g;
    }
    final Runnable preview=()->send(Protocol.TEMP);

    int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    LinearLayout group(LinearLayout parent,boolean row){
        LinearLayout l=new LinearLayout(this);
        l.setOrientation(row?0:1);
        l.setGravity(Gravity.CENTER_VERTICAL);
        if(parent!=null) parent.addView(l,-1,-2);
        return l;
    }
    TextView text(LinearLayout parent,String title,int size,int color){
        TextView t=new TextView(this);
        t.setText(title); t.setTextSize(size); t.setTextColor(color);
        t.setPadding(dp(6),dp(6),dp(6),dp(6));
        parent.addView(t,new LinearLayout.LayoutParams(parent.getOrientation()==0?0:-1,-2,parent.getOrientation()==0?1:0));
        return t;
    }
    Button action(LinearLayout parent,String title,Runnable run){
        Button b=new Button(this);
        b.setText(title); b.setAllCaps(false); b.setTextSize(14); b.setTextColor(PAPER);
        b.setMinHeight(dp(48)); b.setOnClickListener(v->run.run());
        b.setPadding(dp(4),dp(5),dp(4),dp(5));
        b.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(0x33ffffff),surface(0xff24282c,0xff34393e),null));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-2,1);
        p.setMargins(dp(3),dp(3),dp(3),dp(3));parent.addView(b,p);
        return b;
    }
    void note(String message){status.setText(message);}
    void alert(String title,String message,Runnable run){
        new AlertDialog.Builder(this).setTitle(title).setMessage(message)
            .setNegativeButton("Отмена",null).setPositiveButton("Продолжить",(d,i)->run.run()).show();
    }
    String name(byte[] patch){
        StringBuilder s=new StringBuilder();
        for(int i=97;i<128;i+=2)s.append((char)patch[i]);
        return s.toString().trim();
    }
    String encode(byte[] bytes){return Base64.encodeToString(bytes,Base64.NO_WRAP);}
    byte[] get(String key){
        String data=store.getString(key,null);
        return data==null?null:Base64.decode(data,Base64.NO_WRAP);
    }
    void save(){
        if(demo)return;
        store.edit().putString("draft",encode(raw)).apply();
    }
    void change(int address,int value){
        raw[address]=(byte)value;
        save();
        handler.removeCallbacks(preview);
        if(live.isChecked())handler.postDelayed(preview,220);
    }
    void load(byte[] bytes){
        demo=false;
        handler.removeCallbacks(preview);
        live.setChecked(false);
        raw=bytes;
        save();
        render();
    }

    interface Job { Runnable run() throws Exception; }
    void perform(String label,Job job){
        if(busy){note("Дождись завершения USB-операции");return;}
        busy=true;
        note(label);
        worker.execute(()->{
            try{
                Runnable done=job.run();
                handler.post(()->{
                    busy=false;
                    if(isDestroyed())return;
                    done.run();
                });
            }catch(Exception e){
                pedal.close();
                handler.post(()->{
                    busy=false; connected=false; live.setChecked(false);
                    note("USB: "+e.getMessage());
                });
            }
        });
    }
    void connect(){
        if(busy)return;
        for(UsbDevice d:usb.getDeviceList().values()){
            if(d.getVendorId()!=0x0582 || !String.valueOf(d.getProductName()).toUpperCase(Locale.ROOT).replace("-","").contains("ME25"))continue;
            candidate=d;
            if(!usb.hasPermission(d)){
                PendingIntent intent=PendingIntent.getBroadcast(this,0,new Intent(permission).setPackage(getPackageName()),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
                usb.requestPermission(d,intent);
                return;
            }
            perform("Проверяю ME-25…",()->{
                pedal.open(usb,d);
                return ()->{connected=true;note("ME-25 подключён · USB");};
            });
            return;
        }
        note("ME-25 не найден. Проверь USB OTG и питание");
    }
    final BroadcastReceiver receiver=new BroadcastReceiver(){
        public void onReceive(Context ctx,Intent i){
            if(permission.equals(i.getAction())){
                if(candidate!=null && usb.hasPermission(candidate))connect();
                else note("Нет разрешения на USB");
            }else if(candidate!=null && !usb.getDeviceList().containsKey(candidate.getDeviceName())){
                connected=false;live.setChecked(false);
                worker.execute(pedal::close);
                note("ME-25 отключён");
            }
        }
    };
    void read(int slot){
        if(busy)return;
        if(!connected){note("Сначала нажми USB");return;}
        live.setChecked(false);
        perform("Читаю патч…",()->{
            byte[] data=pedal.read(slot);
            return ()->{
                if(!demo && raw!=null)store.edit().putString("Предыдущий черновик",encode(raw)).apply();
                load(data);
                note("Загружен "+name(data)+" · Live выключен");
            };
        });
    }
    void send(int slot){
        if(demo){note("Демо · прочитай TEMP для работы с педалью");return;}
        if(raw==null){note("Сначала прочитай патч");return;}
        if(!connected){note("Сначала подключи ME-25");live.setChecked(false);return;}
        if(busy){
            if(slot==120 && live.isChecked())handler.postDelayed(preview,250);
            else note("USB занят. Повтори после завершения");
            return;
        }
        byte[] copy=raw.clone();
        perform("Передача и проверка…",()->{
            if(slot!=120){
                byte[] original=pedal.read(slot);
                String key="Копия "+slotName(slot)+" · "+System.currentTimeMillis();
                if(!store.edit().putString(key,encode(original)).commit())
                    throw new IOException("Не удалось сохранить копию. Запись отменена");
            }
            pedal.write(slot,copy);
            return ()->note("Проверено · "+(slot==120?"TEMP":slotName(slot))+" · "+name(copy));
        });
    }
    String slotName(int i){
        return schema.optJSONArray("banks").optJSONObject(i/10).optString("name")+" / "+(i%10+1);
    }
    void slots(boolean write){
        if(write && demo){note("Демо · запись отключена");return;}
        if(write && raw==null){note("Сначала прочитай патч");return;}
        live.setChecked(false);
        String[] names=new String[write?60:120];
        for(int i=0;i<names.length;i++)names[i]=slotName(i);
        new AlertDialog.Builder(this).setTitle(write?"Записать в USER":"Прочитать слот")
            .setItems(names,(dialog,i)->{
                if(!write)read(i);
                else alert("Перезаписать "+names[i]+"?","Патч «"+name(raw)+"» заменит содержимое слота. Старая версия сохранится на телефоне. Не отключай питание.",()->send(i));
            }).show();
    }
    void library(){
        ArrayList<String> keys=new ArrayList<>(store.getAll().keySet());
        keys.remove("draft");
        Collections.sort(keys);
        if(keys.isEmpty()){note("Пока нет сохранённых патчей");return;}
        new AlertDialog.Builder(this).setTitle("Патчи на телефоне")
            .setItems(keys.toArray(new String[0]),(dialog,i)->{
                if(busy)return;
                byte[] copy=get(keys.get(i));
                if(!demo && raw!=null)store.edit().putString("Предыдущий черновик",encode(raw)).apply();
                load(copy); note("Открыт локально · "+name(copy));
            }).show();
    }
    void localSave(){
        if(demo){note("Демо · сначала прочитай настоящий патч");return;}
        if(raw==null){note("Сначала прочитай патч");return;}
        EditText field=new EditText(this);
        field.setText(name(raw));field.selectAll();
        new AlertDialog.Builder(this).setTitle("Имя патча · до 16 символов ASCII").setView(field)
            .setNegativeButton("Отмена",null).setPositiveButton("Сохранить",(d,i)->{
                String n=field.getText().toString().trim();
                if(!n.matches("[ -~]{1,16}")){note("Используй латиницу, цифры и пробелы");return;}
                for(int j=0;j<16;j++)raw[97+2*j]=(byte)(j<n.length()?n.charAt(j):32);
                store.edit().putString(n+" · "+System.currentTimeMillis(),encode(raw)).apply();
                save();render();note("Копия сохранена на телефоне");
            }).show();
    }

    void toggle(LinearLayout parent,String title,int addr){
        LinearLayout row=group(parent,true);
        text(row,title,17,PAPER);
        Switch sw=new Switch(this);
        sw.setContentDescription(title);sw.setMinHeight(dp(48));sw.setChecked(raw[addr]!=0);
        sw.setOnCheckedChangeListener((v,on)->change(addr,on?1:0));
        row.addView(sw);
    }
    String format(JSONObject f,int v){
        JSONArray labels=f.optJSONArray("labels");
        if(labels!=null)return labels.optString(v,Integer.toString(v));
        switch(f.optString("scale")){
            case "ms":return v+" мс";
            case "x10ms":return v*10+" мс";
            case "x100ms":return v*100+" мс";
            default:return v+" "+f.optString("unit","");
        }
    }
    void fields(JSONArray list){
        for(int i=0;i<list.length();i++){
            JSONObject f=list.optJSONObject(i);
            int addr=f.optInt("addr");
            String label=f.optString("label");
            LinearLayout row=group(editor,true);
            text(row,label,15,DIM);
            TextView value=text(row,format(f,raw[addr]),16,PAPER);
            value.setGravity(Gravity.END);
            LinearLayout controls=group(editor,true);
            SeekBar bar=new SeekBar(this);
            bar.setContentDescription(label);
            bar.setMin(f.optInt("min"));bar.setMax(f.optInt("max"));bar.setProgress(raw[addr]);
            bar.setProgressTintList(android.content.res.ColorStateList.valueOf(ORANGE));
            bar.setThumbTintList(android.content.res.ColorStateList.valueOf(ORANGE));
            Button minus=action(controls,"−",()->bar.setProgress(bar.getProgress()-1));
            controls.addView(bar,new LinearLayout.LayoutParams(0,dp(48),4));
            Button plus=action(controls,"+",()->bar.setProgress(bar.getProgress()+1));
            minus.setContentDescription(label+" −1");plus.setContentDescription(label+" +1");
            bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
                public void onProgressChanged(SeekBar s,int v,boolean user){
                    change(addr,v);value.setText(format(f,v));
                }
                public void onStartTrackingTouch(SeekBar s){}
                public void onStopTrackingTouch(SeekBar s){}
            });
        }
    }
    void render(){
        editor.removeAllViews();
        text(editor,demo?"Демо · без записи":name(raw),24,PAPER).setTypeface(Typeface.DEFAULT_BOLD);
        if(demo)text(editor,"Подключи ME-25 через OTG, нажми USB и выбери «Читать TEMP». Пока можно покрутить ручки.",14,DIM);
        JSONArray fx=schema.optJSONArray("effects");
        LinearLayout rack=editor;
        LinearLayout chain=group(rack,true);
        for(int index=0;index<=fx.length();index++){
        JSONObject block=fx.optJSONObject(index);
        editor=group(rack,false);
        editor.setBackground(surface(0xff1b1e21,0xff303438));
        editor.setPadding(dp(10),dp(6),dp(10),dp(12));
        ((LinearLayout.LayoutParams)editor.getLayoutParams()).topMargin=dp(12);
        if(block==null){
            JSONObject perf=schema.optJSONObject("performance");
            JSONArray switches=perf.optJSONArray("toggles");
            for(int i=0;i<switches.length();i++){
                JSONObject s=switches.optJSONObject(i);toggle(editor,s.optString("label"),s.optInt("addr"));
            }
            fields(perf.optJSONArray("fields"));break;
        }
        int on=block.optInt("on_addr"),accent=Color.parseColor(block.optString("accent"));
        String title=block.optString("title");
        TextView chip=text(chain,new String[]{"FX","CP","OD","AMP","MOD","DLY","REV"}[index],12,DIM);
        chip.setPadding(0,0,0,0);chip.setGravity(Gravity.CENTER);chip.setMinHeight(dp(48));
        chip.setContentDescription(title);
        LinearLayout panel=editor;
        chip.setOnClickListener(v->((ScrollView)rack.getParent()).smoothScrollTo(0,panel.getTop()));
        LinearLayout head=group(editor,true);
        TextView label=text(head,title,19,PAPER);
        label.setTypeface(Typeface.create("sans-serif-condensed",Typeface.BOLD));
        Switch sw=new Switch(this);sw.setMinHeight(dp(48));sw.setContentDescription(title);
        sw.setChecked(raw[on]!=0);head.addView(sw);
        Runnable paint=()->{
            int c=sw.isChecked()?accent:DIM;
            chip.setTextColor(c);label.setTextColor(c);
            sw.setThumbTintList(android.content.res.ColorStateList.valueOf(c));
            sw.setTrackTintList(android.content.res.ColorStateList.valueOf((c&0xffffff)|0x55000000));
        };
        paint.run();sw.setOnCheckedChangeListener((v,enabled)->{change(on,enabled?1:0);paint.run();});
        label.setOnClickListener(v->sw.toggle());
        int addr=block.optInt("type_addr");
        JSONArray types=block.optJSONArray("types");
        String[] labels=new String[types.length()];
        for(int i=0;i<labels.length;i++)labels[i]=types.optJSONObject(i).optString("name");
        JSONObject type=types.optJSONObject(raw[addr]);
        action(group(editor,true),type==null?"Выбери модель":labels[raw[addr]]+"  ▾",()->
            new AlertDialog.Builder(this).setTitle("Модель").setItems(labels,(d,i)->{change(addr,i);render();}).show());
        if(type!=null){
            JSONArray params=type.optJSONArray("fields");
            LinearLayout row=null;
            int cols=getResources().getConfiguration().screenWidthDp>=600?6:3;
            for(int k=0;k<params.length();k++){
                if(k%cols==0)row=group(editor,true);
                JSONObject f=params.optJSONObject(k);
                Dial dial=new Dial(f,accent);
                row.addView(dial,new LinearLayout.LayoutParams(0,dp(122),1));
            }
        }
        }
        editor=rack;
    }

    final class Dial extends View {
        final JSONObject field;
        final int addr,lo,hi,color;
        final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        float start;
        int initial;
        boolean moved;
        Dial(JSONObject f,int accent){
            super(Studio.this);field=f;color=accent;addr=f.optInt("addr");
            lo=f.optInt("min");hi=f.optInt("max");setClickable(true);setFocusable(true);
            describe();
        }
        void describe(){setContentDescription(field.optString("label")+" "+format(field,raw[addr]));}
        void update(int n){
            int value=Math.max(lo,Math.min(hi,n));
            if(value!=raw[addr]){change(addr,value);describe();invalidate();}
        }
        @Override public boolean onTouchEvent(MotionEvent e){
            switch(e.getActionMasked()){
                case MotionEvent.ACTION_DOWN:
                    getParent().requestDisallowInterceptTouchEvent(true);
                    start=e.getY();initial=raw[addr];moved=false;break;
                case MotionEvent.ACTION_MOVE:
                    float dy=start-e.getY();
                    if(Math.abs(dy)>dp(4))moved=true;
                    if(moved)update(initial+Math.round(dy*(hi-lo)/dp(180)));break;
                case MotionEvent.ACTION_UP:if(!moved)performClick();break;
            }
            return true;
        }
        @Override public boolean performClick(){
            super.performClick();
            NumberPicker picker=new NumberPicker(Studio.this);
            picker.setMinValue(lo);picker.setMaxValue(hi);picker.setValue(raw[addr]);
            picker.setWrapSelectorWheel(false);
            new AlertDialog.Builder(Studio.this).setTitle(field.optString("label")).setView(picker)
                .setNegativeButton("Отмена",null).setPositiveButton("Применить",(d,i)->{picker.clearFocus();update(picker.getValue());}).show();
            return true;
        }
        void caption(Canvas c,String s,int y,int size,int tint){
            p.setStyle(Paint.Style.FILL);p.setTextAlign(Paint.Align.CENTER);p.setColor(tint);
            p.setTextSize(dp(size));p.setTextScaleX(1);
            p.setTextScaleX(Math.min(1,(getWidth()-dp(4))/Math.max(1,p.measureText(s))));
            c.drawText(s,0,dp(y),p);
        }
        @Override protected void onDraw(Canvas c){
            c.translate(getWidth()/2f,dp(52));
            float r=Math.min(dp(32),getWidth()*.38f);
            float sweep=270f*Math.max(0,Math.min(1,(raw[addr]-lo)/(float)Math.max(1,hi-lo)));
            p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeWidth(dp(3));
            p.setColor(0xff41474c);c.drawArc(-r,-r,r,r,135,270,false,p);
            p.setColor(color);c.drawArc(-r,-r,r,r,135,sweep,false,p);
            p.setStyle(Paint.Style.FILL);p.setColor(0xff0f1113);c.drawCircle(0,0,r-dp(4),p);
            p.setColor(0xff34393e);c.drawCircle(0,0,r-dp(6),p);
            c.save();c.rotate(225+sweep);p.setColor(PAPER);c.drawLine(0,-r+dp(9),0,-r+dp(18),p);c.restore();
            caption(c,format(field,raw[addr]),40,16,color);
            caption(c,field.optString("label"),60,13,DIM);
        }
    }

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        store=getSharedPreferences("patches",MODE_PRIVATE);
        usb=(UsbManager)getSystemService(USB_SERVICE);
        permission=getPackageName()+".USB";
        IntentFilter filter=new IntentFilter(permission);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(receiver,filter,RECEIVER_NOT_EXPORTED);
        else registerReceiver(receiver,filter);
        try(Scanner scanner=new Scanner(getAssets().open("schema.json"),"UTF-8")){
            schema=new JSONObject(scanner.useDelimiter("\\A").next());
        }catch(Exception e){throw new IllegalStateException(e);}
        raw=get("draft");
        if(raw==null){
            demo=true;raw=new byte[128];
            JSONArray fx=schema.optJSONArray("effects");
            for(int i=0;i<fx.length();i++){
                JSONObject b=fx.optJSONObject(i);
                raw[b.optInt("on_addr")]=(byte)(i==1 || i==3 || i==5?1:0);
                JSONArray args=b.optJSONArray("types").optJSONObject(0).optJSONArray("fields");
                for(int j=0;j<args.length();j++){
                    JSONObject f=args.optJSONObject(j);
                    raw[f.optInt("addr")]=(byte)(f.optInt("max")*(j+2)/(j+4));
                }
            }
        }
        LinearLayout root=group(null,false);
        root.setBackgroundColor(INK);
        root.setOnApplyWindowInsetsListener((v,in)->{
            v.setPadding(dp(12)+in.getSystemWindowInsetLeft(),in.getSystemWindowInsetTop(),dp(12)+in.getSystemWindowInsetRight(),in.getSystemWindowInsetBottom());
            return in;
        });
        LinearLayout top=group(root,true);
        text(top,"ME-25 Studio",24,PAPER).setTypeface(Typeface.create("sans-serif-condensed",Typeface.BOLD));
        live=new Switch(this);live.setText("Live  ");live.setMinHeight(dp(48));top.addView(live);
        live.setOnCheckedChangeListener((v,on)->{
            handler.removeCallbacks(preview);
            if(on && (demo || raw==null || !connected || busy)){v.setChecked(false);note("Сначала подключи USB и прочитай патч");}
            else if(on)send(120);
        });
        status=text(root,"ME-25 · без подключения",14,DIM);
        LinearLayout tools=group(root,true);
        action(tools,"USB",this::connect);
        action(tools,"Читать TEMP",()->read(120));
        action(tools,"Слоты",()->slots(false));
        ScrollView scroll=new ScrollView(this);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        editor=group(null,false);scroll.addView(editor,-1,-2);
        LinearLayout local=group(root,true);
        action(local,"Библиотека",this::library);action(local,"На телефон",this::localSave);
        LinearLayout foot=group(root,true);
        Button listen=action(foot,"Слушать TEMP",()->send(120));
        listen.setBackgroundTintList(android.content.res.ColorStateList.valueOf(ORANGE));listen.setTextColor(INK);
        action(foot,"Записать в USER",()->slots(true));
        setContentView(root);render();
    }
    @Override protected void onPause(){
        live.setChecked(false);super.onPause();
    }
    @Override protected void onDestroy(){
        unregisterReceiver(receiver);
        handler.removeCallbacks(preview);
        worker.execute(pedal::close);worker.shutdown();super.onDestroy();
    }
}
