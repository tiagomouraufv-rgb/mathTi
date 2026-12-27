package com.tiago.folhadecalculo;

import android.content.ActivityNotFoundException;
import android.content.ContentProviderClient;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import java.security.MessageDigest;

/**
 * Pede ao app Dr Cloud o endereço local (127.0.0.1) da área do MathTi na nuvem. O MathTi tem outra assinatura, então a
 * pessoa permite uma vez na tela do Dr Cloud, conferindo um código. Só conversa com o Dr Cloud verdadeiro: confere o
 * certificado dele. Com a tela aberta, a ligação fica presa para o Android não fechar o Dr Cloud.
 */
final class DrCloud {
    interface Resposta { void vem(String id, boolean ok, String texto); }

    private static final String APP = "com.tiago.drcloud";
    private final Context c;
    private final Resposta r;
    private ContentProviderClient preso;

    DrCloud(Context c, Resposta r) { this.c = c; this.r = r; }

    @SuppressWarnings("deprecation")
    private boolean verdadeiro() throws Exception {
        PackageManager p = c.getPackageManager();
        Signature[] s;
        try {
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo i = p.getPackageInfo(APP, PackageManager.GET_SIGNING_CERTIFICATES);
                s = i.signingInfo == null ? null : i.signingInfo.getApkContentsSigners();
            } else s = p.getPackageInfo(APP, PackageManager.GET_SIGNATURES).signatures;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
        if (s == null || s.length != 1) return false;
        StringBuilder h = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(s[0].toByteArray())) h.append(String.format("%02x", b));
        return h.toString().equals(c.getString(R.string.drcloud_certificado));
    }

    void pega(String id, boolean novo) {
        new Thread(() -> {
            try {
                if (!verdadeiro()) { r.vem(id, false, "O Dr Cloud não está instalado neste aparelho."); return; }
                Bundle b = c.getContentResolver().call(Uri.parse("content://" + APP + ".apps"), novo ? "novo" : "pega", null, null);
                String base = b == null ? null : b.getString("base"), codigo = b == null ? null : b.getString("codigo");
                if (codigo != null && codigo.matches("\\d{4}")) {
                    segura();
                    r.vem(id, true, "codigo:" + codigo);
                    Intent i = c.getPackageManager().getLaunchIntentForPackage(APP);
                    // um instante para a pessoa ler o código aqui antes de a tela do Dr Cloud abrir
                    Thread.sleep(2500);
                    if (i != null) c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    return;
                }
                if (base == null || !base.matches("http://127\\.0\\.0\\.1:\\d+/t/[0-9a-f]+/")) { r.vem(id, false, b == null || b.getString("erro") == null ? "O Dr Cloud não respondeu." : b.getString("erro")); return; }
                segura();
                r.vem(id, true, base);
            } catch (ActivityNotFoundException semTela) {
                // o código já foi mostrado: a pessoa abre o Dr Cloud à mão
            } catch (IllegalArgumentException | SecurityException velho) {
                r.vem(id, false, "Atualize o Dr Cloud neste aparelho.");
            } catch (Exception e) {
                r.vem(id, false, "O Dr Cloud não respondeu. Abra o app Dr Cloud e tente de novo.");
            }
        }, "drcloud").start();
    }

    private synchronized void segura() {
        if (preso != null) preso.close();
        preso = c.getContentResolver().acquireUnstableContentProviderClient(APP + ".apps");
    }

    synchronized void fim() {
        if (preso != null) preso.close();
        preso = null;
    }
}
