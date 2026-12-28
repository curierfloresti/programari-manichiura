package ro.manichiura.programari;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.RingtoneManager;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL = "programari";

    @Override
    public void onReceive(Context c, Intent intent) {
        String id = intent.getStringExtra("id");
        String name = intent.getStringExtra("name");
        String time = intent.getStringExtra("time");
        if (name == null) name = "";
        if (time == null) time = "";
        if (id == null) id = "appt";

        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
            if (ch == null) {
                ch = new NotificationChannel(CHANNEL, "Programări", NotificationManager.IMPORTANCE_HIGH);
                ch.enableVibration(true);
                ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), null);
                nm.createNotificationChannel(ch);
            }
        }

        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, CHANNEL)
                : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("Programare la ora " + time)
                .setContentText("Peste 30 de minute este programată " + name + " (ora " + time + ").")
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT < 26) {
            b.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION));
            b.setPriority(Notification.PRIORITY_HIGH);
        }
        nm.notify(id.hashCode(), b.build());
    }
}
