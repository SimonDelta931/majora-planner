package it.majora.planner;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.Consumer;

/** Server locale (solo 127.0.0.1): serve il planner dal programma e salva i dati su disco. */
public final class AppServer {
    /* Porta fissa: il planner tiene preferiti e "Salva" nel browser, legati all'indirizzo. */
    static final int PORT = 47615;
    private static final Set<String> DB = Set.of("progetti", "preventivi", "catalogo", "impostazioni", "bozza", "collegamento", "coda");
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html; charset=utf-8", "js", "text/javascript; charset=utf-8",
            "css", "text/css; charset=utf-8", "webp", "image/webp", "png", "image/png",
            "jpg", "image/jpeg", "svg", "image/svg+xml", "woff2", "font/woff2", "json", "application/json");

    private final Store store;
    private final Path webDir;                    // null = file dentro il jar
    private final BiConsumer<String, byte[]> saver;
    private final Consumer<URI> opener;
    private HttpServer http;
    Runnable fullscreen = () -> { };

    public AppServer(Store store, Path webDir, BiConsumer<String, byte[]> saver, Consumer<URI> opener) {
        this.store = store;
        this.webDir = webDir;
        this.saver = saver;
        this.opener = opener;
    }

    public String start(int port) throws IOException {
        http = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), port), 0);
        http.createContext("/", this::handle);
        http.start();
        return "http://127.0.0.1:" + http.getAddress().getPort() + "/";
    }

    private void handle(HttpExchange x) throws IOException {
        try (x) {
            // blocca pagine esterne che provino a raggiungere il server locale
            String host = x.getRequestHeaders().getFirst("Host");
            if (host == null || !host.equals("127.0.0.1:" + http.getAddress().getPort())) { send(x, 403, "text/plain", new byte[0]); return; }
            String path = x.getRequestURI().getPath();
            if (path.startsWith("/desk/")) desk(x, path.substring(6));
            else file(x, path.equals("/") ? "index.html" : path.substring(1));
        } catch (Exception e) {
            e.printStackTrace();
            send(x, 500, "text/plain", String.valueOf(e.getMessage()).getBytes(StandardCharsets.UTF_8));
        }
    }

    private void desk(HttpExchange x, String cmd) throws IOException {
        String method = x.getRequestMethod();
        // le scritture richiedono un'intestazione che un altro sito non può inviare
        if (!method.equals("GET") && !"1".equals(x.getRequestHeaders().getFirst("x-mj-desk"))) { send(x, 403, "text/plain", new byte[0]); return; }
        if (cmd.startsWith("db/") && DB.contains(cmd.substring(3))) {
            String name = cmd.substring(3);
            if (method.equals("PUT")) store.write(name, x.getRequestBody().readAllBytes());
            send(x, 200, "application/json", store.read(name));
        } else if (cmd.equals("save") && method.equals("POST")) {
            saver.accept(Store.safeName(query(x, "name")), x.getRequestBody().readAllBytes());
            send(x, 200, "application/json", "{}".getBytes());
        } else if (cmd.equals("fullscreen") && method.equals("POST")) {
            fullscreen.run();
            send(x, 200, "application/json", "{}".getBytes());
        } else if (cmd.equals("open") && method.equals("POST")) {
            URI u = URI.create(new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) opener.accept(u);
            send(x, 200, "application/json", "{}".getBytes());
        } else send(x, 404, "text/plain", new byte[0]);
    }

    private static String query(HttpExchange x, String key) {
        String q = x.getRequestURI().getRawQuery();
        if (q != null) for (String p : q.split("&"))
            if (p.startsWith(key + "=")) return URLDecoder.decode(p.substring(key.length() + 1), StandardCharsets.UTF_8);
        return "";
    }

    private void file(HttpExchange x, String rel) throws IOException {
        if (rel.contains("..") || rel.contains("\\") || rel.contains(":")) { send(x, 404, "text/plain", new byte[0]); return; }
        byte[] body = rel.startsWith("desktop/") ? resource("/" + rel) : web(rel);
        if (body == null) { send(x, 404, "text/plain", new byte[0]); return; }
        if (rel.equals("index.html")) {
            String html = new String(body, StandardCharsets.UTF_8)
                    .replace("</head>", "<link rel=\"stylesheet\" href=\"/desktop/desktop.css\">\n<link rel=\"stylesheet\" href=\"/desktop/studio.css\">\n<link rel=\"stylesheet\" href=\"/desktop/guide.css\">\n<link rel=\"stylesheet\" href=\"/desktop/basic.css\">\n</head>")
                    .replace("</body>", "<script src=\"/desktop/desktop.js\"></script>\n<script src=\"/desktop/studio.js\"></script>\n<script src=\"/desktop/guide.js\"></script>\n<script src=\"/desktop/basic.js\"></script>\n<script src=\"/desktop/config.js\"></script>\n<script src=\"/desktop/sync.js\"></script>\n</body>");
            body = html.getBytes(StandardCharsets.UTF_8);
        }
        String ext = rel.substring(rel.lastIndexOf('.') + 1);
        send(x, 200, TYPES.getOrDefault(ext, "application/octet-stream"), body);
    }

    private byte[] web(String rel) throws IOException {
        if (webDir == null) return resource("/web/" + rel);
        Path f = webDir.resolve(rel);
        return Files.isRegularFile(f) ? Files.readAllBytes(f) : null;
    }

    private static byte[] resource(String name) throws IOException {
        try (InputStream in = AppServer.class.getResourceAsStream(name)) {
            return in == null ? null : in.readAllBytes();
        }
    }

    private static void send(HttpExchange x, int code, String type, byte[] body) throws IOException {
        x.getResponseHeaders().set("Content-Type", type);
        x.getResponseHeaders().set("Cache-Control", "no-store");
        x.sendResponseHeaders(code, body.length == 0 ? -1 : body.length);
        if (body.length > 0) x.getResponseBody().write(body);
    }
}
