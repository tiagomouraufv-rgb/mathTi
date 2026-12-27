package com.tiago.folhadecalculo;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Baixa a versão nova da página de Releases do MathTi e instala por cima. As folhas continuam. */
public class Instalador extends BroadcastReceiver {
    private static final String RESPOSTA = "com.tiago.folhadecalculo.INSTALOU";

    static void baixa(Context c, String url) throws IOException {
        if (!url.startsWith("https://github.com/tiagomouraufv-rgb/mathTi/releases/download/")) throw new IOException("endereço recusado");
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        try {
            if (h.getResponseCode() != 200) throw new IOException("o GitHub respondeu " + h.getResponseCode());
            PackageInstaller i = c.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            // o Android só aceita se for o mesmo app, com a mesma assinatura
            p.setAppPackageName(c.getPackageName());
            int id = i.createSession(p);
            try (PackageInstaller.Session s = i.openSession(id)) {
                try (InputStream in = h.getInputStream(); OutputStream o = s.openWrite("app", 0, -1)) {
                    byte[] b = new byte[1 << 16];
                    long n = 0;
                    for (int k; (k = in.read(b)) > 0; n += k) o.write(b, 0, k);
                    if (h.getContentLengthLong() > 0 && n != h.getContentLengthLong()) throw new IOException("a internet caiu no meio");
                    s.fsync(o);
                } catch (IOException e) {
                    s.abandon();
                    throw e;
                }
                Intent r = new Intent(c, Instalador.class).setAction(RESPOSTA);
                s.commit(PendingIntent.getBroadcast(c, id, r, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
            }
        } finally {
            h.disconnect();
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context c, Intent i) {
        if (!RESPOSTA.equals(i.getAction())) return;
        int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent pergunta = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (pergunta != null) c.startActivity(pergunta.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (s != PackageInstaller.STATUS_SUCCESS && s != PackageInstaller.STATUS_FAILURE_ABORTED) Toast.makeText(c, "A atualização não foi instalada.", Toast.LENGTH_LONG).show();
    }
}
