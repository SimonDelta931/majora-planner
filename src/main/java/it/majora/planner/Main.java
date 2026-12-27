package it.majora.planner;

import java.awt.BorderLayout;
import java.awt.Desktop;
import java.awt.FileDialog;
import java.awt.GraphicsDevice;
import java.io.File;
import java.io.IOException;
import java.net.BindException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import javax.swing.ImageIcon;
import javax.swing.JFrame;
import javax.swing.JOptionPane;
import javax.swing.SwingUtilities;
import javax.swing.WindowConstants;
import me.friwi.jcefmaven.CefAppBuilder;
import me.friwi.jcefmaven.MavenCefAppHandlerAdapter;
import org.cef.CefApp;
import org.cef.CefClient;
import org.cef.browser.CefBrowser;

/** Finestra del programma: Chromium (JCEF) con dentro il planner. */
public final class Main {
    private static JFrame frame;

    public static void main(String[] args) throws Exception {
        // usato solo durante la creazione dell'installer: scarica Chromium da mettere nel pacchetto
        if (args.length == 2 && args[0].equals("--install-jcef")) {
            CefAppBuilder b = new CefAppBuilder();
            b.setInstallDir(new File(args[1]));
            b.install();
            return;
        }
        try {
            start();
        } catch (Throwable e) {
            e.printStackTrace();
            JOptionPane.showMessageDialog(null, e instanceof BindException
                    ? "Majora Planner è già aperto."
                    : "Impossibile avviare Majora Planner:\n" + e, "Majora Planner", JOptionPane.ERROR_MESSAGE);
            System.exit(1);
        }
    }

    private static void start() throws Exception {
        Path data = Store.defaultDir();
        AppServer server = new AppServer(new Store(data), null, Main::saveFile, Main::openExternal);
        server.fullscreen = () -> SwingUtilities.invokeLater(Main::toggleFullscreen);
        String url = server.start(AppServer.PORT);

        CefAppBuilder builder = new CefAppBuilder();
        // nell'installer Chromium è già nella cartella del programma ($APPDIR/jcef)
        builder.setInstallDir(new File(System.getProperty("mj.jcef", data.resolve("jcef").toString())));
        builder.getCefSettings().windowless_rendering_enabled = false;
        builder.getCefSettings().cache_path = data.resolve("browser").toString();
        builder.setAppHandler(new MavenCefAppHandlerAdapter() { });
        CefApp app = builder.build();
        CefClient client = app.createClient();
        CefBrowser browser = client.createBrowser(url, false, false);

        SwingUtilities.invokeLater(() -> {
            frame = new JFrame("Majora Planner");
            frame.add(browser.getUIComponent(), BorderLayout.CENTER);
            frame.setSize(1400, 900);
            frame.setLocationRelativeTo(null);
            frame.setExtendedState(JFrame.MAXIMIZED_BOTH);
            frame.setDefaultCloseOperation(WindowConstants.DO_NOTHING_ON_CLOSE);
            frame.addWindowListener(new java.awt.event.WindowAdapter() {
                @Override public void windowClosing(java.awt.event.WindowEvent e) {
                    CefApp.getInstance().dispose();
                    frame.dispose();
                    System.exit(0);
                }
            });
            frame.setIconImage(new ImageIcon(Main.class.getResource("/desktop/logo.png")).getImage());
            frame.setVisible(true);
        });
    }

    private static void toggleFullscreen() {
        GraphicsDevice screen = frame.getGraphicsConfiguration().getDevice();
        boolean full = screen.getFullScreenWindow() == frame;
        frame.dispose();
        frame.setUndecorated(!full);
        screen.setFullScreenWindow(full ? null : frame);
        if (full) frame.setExtendedState(JFrame.MAXIMIZED_BOTH);
        frame.setVisible(true);
    }

    private static void saveFile(String name, byte[] bytes) {
        SwingUtilities.invokeLater(() -> {
            FileDialog d = new FileDialog(frame, "Salva file", FileDialog.SAVE);
            d.setFile(name);
            d.setVisible(true);
            if (d.getFile() == null) return;
            try {
                Files.write(Path.of(d.getDirectory(), d.getFile()), bytes);
            } catch (IOException e) {
                JOptionPane.showMessageDialog(frame, "Non sono riuscito a salvare: " + e.getMessage());
            }
        });
    }

    private static void openExternal(URI u) {
        try {
            Desktop.getDesktop().browse(u);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
