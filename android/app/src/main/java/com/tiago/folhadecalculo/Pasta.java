package com.tiago.folhadecalculo;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;

import org.json.JSONArray;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * A pasta "MathTi" do aparelho, dentro da que a pessoa escolheu no seletor do Android: um arquivo por folha, à vista no
 * app Arquivos. A permissão é só dessa pasta e continua valendo depois de reiniciar.
 */
class Pasta {
    private static final String NOME = "MathTi", TIPO = "application/octet-stream"; // com este tipo o Android não muda o nome do arquivo
    private final Context c;
    private Map<String, String> ids = new HashMap<>(); // nome do arquivo → número dele no Android

    Pasta(Context c) { this.c = c.getApplicationContext(); }

    private SharedPreferences guardado() { return c.getSharedPreferences("pasta", Context.MODE_PRIVATE); }

    static Intent pedido() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        // o seletor já abre em Documentos
        i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Documents"));
        return i;
    }

    /** Usa a pasta escolhida: se ela não se chama MathTi, cria uma MathTi dentro. Devolve o nome para mostrar. */
    synchronized String usa(Uri arvore) throws Exception {
        ContentResolver r = c.getContentResolver();
        r.takePersistableUriPermission(arvore, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        String raiz = DocumentsContract.getTreeDocumentId(arvore), dir = null;
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(arvore, raiz);
        String nome = "";
        try (Cursor q = r.query(doc, new String[]{Document.COLUMN_DISPLAY_NAME}, null, null, null)) { if (q != null && q.moveToFirst()) nome = q.getString(0); }
        if (NOME.equals(nome)) dir = raiz;
        else {
            try (Cursor q = r.query(DocumentsContract.buildChildDocumentsUriUsingTree(arvore, raiz), new String[]{Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE}, null, null, null)) {
                while (q != null && q.moveToNext()) if (NOME.equals(q.getString(1)) && Document.MIME_TYPE_DIR.equals(q.getString(2))) dir = q.getString(0);
            }
            if (dir == null) dir = DocumentsContract.getDocumentId(DocumentsContract.createDocument(r, doc, Document.MIME_TYPE_DIR, NOME));
        }
        guardado().edit().putString("arvore", arvore.toString()).putString("dir", dir).commit();
        ids = new HashMap<>();
        lista();
        return NOME.equals(nome) ? NOME : nome + "/" + NOME;
    }

    private Uri arvore() throws FileNotFoundException {
        String s = guardado().getString("arvore", null);
        if (s == null) throw new FileNotFoundException("nenhuma pasta escolhida");
        return Uri.parse(s);
    }

    private Uri doc(String id) throws FileNotFoundException { return DocumentsContract.buildDocumentUriUsingTree(arvore(), id); }

    /** [[nome, hora, tamanho], …] em base64 */
    synchronized String lista() throws Exception {
        JSONArray o = new JSONArray();
        Map<String, String> m = new HashMap<>();
        Uri f = DocumentsContract.buildChildDocumentsUriUsingTree(arvore(), guardado().getString("dir", ""));
        try (Cursor q = c.getContentResolver().query(f, new String[]{Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_LAST_MODIFIED, Document.COLUMN_SIZE, Document.COLUMN_MIME_TYPE}, null, null, null)) {
            if (q == null) throw new FileNotFoundException("a pasta não respondeu");
            while (q.moveToNext()) {
                if (Document.MIME_TYPE_DIR.equals(q.getString(4))) continue;
                m.put(q.getString(1), q.getString(0));
                o.put(new JSONArray().put(q.getString(1)).put(q.getLong(2)).put(q.getLong(3)));
            }
        }
        ids = m;
        return Base64.encodeToString(o.toString().getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private String acha(String nome) throws Exception {
        if (!ids.containsKey(nome)) lista();
        String id = ids.get(nome);
        if (id == null) throw new FileNotFoundException("não achei " + nome);
        return id;
    }

    synchronized String le(String nome) throws Exception {
        try (InputStream in = c.getContentResolver().openInputStream(doc(acha(nome)))) {
            if (in == null) throw new FileNotFoundException(nome);
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            return Base64.encodeToString(b.toByteArray(), Base64.NO_WRAP);
        }
    }

    /** Grava por cima (ou cria) e devolve "hora:tamanho". */
    synchronized String grava(String nome, String texto) throws Exception {
        ContentResolver r = c.getContentResolver();
        if (!ids.containsKey(nome)) lista();
        String id = ids.get(nome);
        if (id == null) {
            Uri u = DocumentsContract.createDocument(r, doc(guardado().getString("dir", "")), TIPO, nome);
            if (u == null) throw new FileNotFoundException("o Android não criou o arquivo");
            ids.put(nome, id = DocumentsContract.getDocumentId(u));
        }
        try (OutputStream out = r.openOutputStream(doc(id), "wt")) {
            if (out == null) throw new FileNotFoundException(nome);
            out.write(texto.getBytes(StandardCharsets.UTF_8));
        }
        try (Cursor q = r.query(doc(id), new String[]{Document.COLUMN_LAST_MODIFIED, Document.COLUMN_SIZE}, null, null, null)) {
            if (q == null || !q.moveToFirst()) throw new FileNotFoundException(nome);
            return q.getLong(0) + ":" + q.getLong(1);
        }
    }

    synchronized void apaga(String nome) throws Exception {
        DocumentsContract.deleteDocument(c.getContentResolver(), doc(acha(nome)));
        ids.remove(nome);
    }
}
