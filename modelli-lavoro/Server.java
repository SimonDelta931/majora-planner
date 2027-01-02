import it.majora.planner.AppServer;
import it.majora.planner.Store;
import java.nio.file.Path;

/** Server di prova per fotografare i modelli: java -cp <classi> Server <cartella web> <cartella dati>. Stampa l'indirizzo. */
public class Server {
    public static void main(String[] args) throws Exception {
        var server = new AppServer(new Store(Path.of(args[1])), Path.of(args[0]), (n, b) -> { }, u -> { });
        System.out.println(server.start(47615));
        Thread.currentThread().join();
    }
}
