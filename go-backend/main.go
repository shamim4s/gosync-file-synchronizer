package main

import (
	"embed"
	"fmt"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/logger"
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// Create an instance of the app structure
	app := NewApp()

	// Setup application menu (top bar on macOS, window top on Windows/Linux)
	appMenu := menu.NewMenu()
	fileMenu := appMenu.AddSubmenu("File")
	fileMenu.AddText("Sync Now", keys.CmdOrCtrl("s"), func(_ *menu.CallbackData) {
		// Globally trigger active sync folders
		log.Println("Global Sync triggered via application menu shortcut")
	})
	fileMenu.AddSeparator()
	fileMenu.AddText("Lock Desktop Session", keys.CmdOrCtrl("l"), func(_ *menu.CallbackData) {
		app.LockSession()
	})
	fileMenu.AddText("Exit", keys.CmdOrCtrl("q"), func(_ *menu.CallbackData) {
		wails.Quit(app.ctx)
	})

	// Setup system tray menu for background synchronization
	systrayMenu := menu.NewMenu()
	systrayMenu.AddText("Open GoSync Cockpit", nil, func(_ *menu.CallbackData) {
		// Restores hidden GUI window
		wails.Show(app.ctx)
	})
	systrayMenu.AddSeparator()
	systrayMenu.AddText("Start Synchronization", nil, func(_ *menu.CallbackData) {
		log.Println("Background syncer started via tray menu.")
	})
	systrayMenu.AddText("Pause Synchronization", nil, func(_ *menu.CallbackData) {
		log.Println("Background syncer paused.")
	})
	systrayMenu.AddSeparator()
	systrayMenu.AddText("Quit", nil, func(_ *menu.CallbackData) {
		wails.Quit(app.ctx)
	})

	// Define full cross-platform options
	err := wails.Run(&options.App{
		Title:             "GoSync Desktop",
		Width:             1024,
		Height:            720,
		MinWidth:          800,
		MinHeight:         600,
		DisableResize:     false,
		Fullscreen:        false,
		Frameless:         false,
		StartHidden:       false,
		HideWindowOnClose: true, // Crucial for background service operation
		BackgroundColour:  &options.RGBA{R: 248, G: 250, B: 252, A: 255}, // Soft background slate
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		Menu:             appMenu,
		Logger:           logger.NewDefaultLogger(),
		LogLevel:         logger.INFO,
		OnStartup:        app.startup,
		OnShutdown:       func(ctx context.Context) { app.domshutdown() },
		Bind: []interface{}{
			app,
		},
		Windows: &windows.Options{
			WebviewIsAccentColorSupported: true,
			UserTheme:                     windows.SystemDefault,
			DisableWindowIcon:             false,
		},
		Mac: &mac.Options{
			TitleBar:             mac.TitleBarDefault(),
			Appearance:           mac.NSAppearanceNameAqua,
			WebviewIsTransparent: true,
			WindowBackgroundIsTranslucent: true,
		},
	})

	if err != nil {
		log.Fatal(fmt.Sprintf("Failed launching Wails environment: %v", err))
	}
}
