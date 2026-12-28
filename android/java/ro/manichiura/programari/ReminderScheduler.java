package ro.manichiura.programari;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

public class ReminderScheduler {
    static final String PREFS = "programari";
    static final String KEY = "appointments";
    static final String KEY_IDS = "scheduled_ids";
    static final long BEFORE = 30L * 60L * 1000L;

    static PendingIntent pi(Context c, String id, String name, String time, int flags) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction("ro.manichiura.programari.REMIND_" + id);
        i.putExtra("id", id);
        i.putExtra("name", name);
        i.putExtra("time", time);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void sync(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply();
        scheduleFromPrefs(c);
    }

    static void scheduleFromPrefs(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String json = sp.getString(KEY, "[]");
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        // cancel alarms scheduled before
        try {
            JSONArray old = new JSONArray(sp.getString(KEY_IDS, "[]"));
            for (int i = 0; i < old.length(); i++) {
                PendingIntent p = pi(c, old.getString(i), "", "", PendingIntent.FLAG_NO_CREATE);
                if (p != null) {
                    am.cancel(p);
                    p.cancel();
                }
            }
        } catch (Exception e) { /* ignore */ }

        JSONArray ids = new JSONArray();
        long now = System.currentTimeMillis();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                String id = o.getString("id");
                long when = o.getLong("when");
                if (when <= now) continue;
                long trigger = when - BEFORE;
                if (trigger < now) trigger = now + 1500;
                String name = o.optString("name", "");
                String time = o.optString("time", "");
                PendingIntent p = pi(c, id, name, time, PendingIntent.FLAG_UPDATE_CURRENT);
                boolean exact = true;
                if (Build.VERSION.SDK_INT >= 31) {
                    try {
                        exact = am.canScheduleExactAlarms();
                    } catch (Exception e) {
                        exact = false;
                    }
                }
                if (exact) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, p);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, p);
                }
                ids.put(id);
            }
        } catch (Exception e) { /* ignore */ }
        sp.edit().putString(KEY_IDS, ids.toString()).apply();
    }
}
