package com.ingen.muldoonslog;

import android.content.res.AssetManager;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/**
 * Lightweight 127.0.0.1 HTTP server serving bundled APK assets/www/ files.
 * Enables ES Modules, import maps, and WebGL textures 100% offline inside Android WebView.
 */
public class LocalAssetServer {
    private final AssetManager assets;
    private ServerSocket serverSocket;
    private volatile boolean running;
    private int port;

    public LocalAssetServer(AssetManager assets) {
        this.assets = assets;
    }

    public int start() throws IOException {
        serverSocket = new ServerSocket(0, 32, InetAddress.getByName("127.0.0.1"));
        port = serverSocket.getLocalPort();
        running = true;

        Thread acceptThread = new Thread(() -> {
            while (running) {
                try {
                    final Socket client = serverSocket.accept();
                    new Thread(() -> handleClient(client)).start();
                } catch (IOException ignored) {
                    if (!running) break;
                }
            }
        }, "MuldoonAssetServer");
        acceptThread.setDaemon(true);
        acceptThread.start();
        return port;
    }

    public void stop() {
        running = false;
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {}
        }
    }

    private void handleClient(Socket socket) {
        try (Socket s = socket) {
            s.setSoTimeout(5000);
            BufferedReader reader = new BufferedReader(
                new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII)
            );
            String requestLine = reader.readLine();
            if (requestLine == null || requestLine.isEmpty()) return;

            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;

            String rawPath = parts[1];
            int q = rawPath.indexOf('?');
            if (q >= 0) rawPath = rawPath.substring(0, q);
            if (rawPath.equals("/") || rawPath.isEmpty()) rawPath = "/index.html";
            if (rawPath.contains("..")) {
                writeResponse(s.getOutputStream(), 403, "text/plain", "Forbidden".getBytes(StandardCharsets.UTF_8));
                return;
            }

            String assetPath = "www" + rawPath;
            byte[] data = readAsset(assetPath);
            if (data == null) {
                writeResponse(s.getOutputStream(), 404, "text/plain", "Not Found".getBytes(StandardCharsets.UTF_8));
                return;
            }

            writeResponse(s.getOutputStream(), 200, mimeFor(rawPath), data);
        } catch (IOException ignored) {
        }
    }

    private byte[] readAsset(String path) {
        try (InputStream is = assets.open(path)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        } catch (IOException e) {
            return null;
        }
    }

    private void writeResponse(OutputStream out, int status, String mime, byte[] body) throws IOException {
        String statusText = status == 200 ? "OK" : (status == 403 ? "Forbidden" : "Not Found");
        String header =
            "HTTP/1.1 " + status + " " + statusText + "\r\n" +
            "Content-Type: " + mime + "\r\n" +
            "Content-Length: " + body.length + "\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json")) return "application/json; charset=utf-8";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }
}
