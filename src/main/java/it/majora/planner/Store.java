package it.majora.planner;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** Archivio sul computer: un file JSON per tipo di dato, con copia di sicurezza. */
public final class Store {
    private final Path dir;

    public Store(Path dir) throws IOException {
        this.dir = Files.createDirectories(dir);
    }

    static Path defaultDir() {
        String os = System.getProperty("os.name").toLowerCase(), home = System.getProperty("user.home");
        if (os.startsWith("windows") && System.getenv("APPDATA") != null) return Path.of(System.getenv("APPDATA"), "MajoraPlanner");
        if (os.startsWith("mac")) return Path.of(home, "Library", "Application Support", "MajoraPlanner");
        return Path.of(home, ".majora-planner");
    }

    public synchronized byte[] read(String name) throws IOException {
        Path f = dir.resolve(name + ".json");
        return Files.exists(f) ? Files.readAllBytes(f) : "null".getBytes(StandardCharsets.UTF_8);
    }

    public synchronized void write(String name, byte[] data) throws IOException {
        if (data.length == 0) throw new IOException("Dati vuoti: non salvo");
        Files.createDirectories(dir);
        Path f = dir.resolve(name + ".json"), tmp = dir.resolve(name + ".tmp");
        Files.write(tmp, data);
        if (Files.exists(f)) Files.copy(f, dir.resolve(name + ".bak"), StandardCopyOption.REPLACE_EXISTING);
        Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING);
    }

    static String safeName(String n) {
        String s = n.replaceAll("[^\\p{L}\\p{N} ._-]", "_").replaceAll("^\\.+", "");
        return s.isBlank() ? "file" : s;
    }
}
