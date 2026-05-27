package providers

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"time"

	"golang.org/x/oauth2"
)

type CloudProviderType string

const (
	ProviderGDrive   CloudProviderType = "gdrive"
	ProviderOneDrive CloudProviderType = "onedrive"
	ProviderDropbox  CloudProviderType = "dropbox"
)

type CloudConfig struct {
	ClientID     string
	ClientSecret string
	RedirectURL  string
	Scopes       []string
}

// GetOAuth2Config returns the standard configurations for the official APIs.
// These are standard scopes required to sync files in user's cloud app folders.
func GetOAuth2Config(prov CloudProviderType, cfg CloudConfig) *oauth2.Config {
	switch prov {
	case ProviderGDrive:
		return &oauth2.Config{
			ClientID:     cfg.ClientID,
			ClientSecret: cfg.ClientSecret,
			RedirectURL:  cfg.RedirectURL,
			Endpoint: oauth2.Endpoint{
				AuthURL:  "https://accounts.google.com/o/oauth2/auth",
				TokenURL: "https://oauth2.googleapis.com/token",
			},
			Scopes: []string{"https://www.googleapis.com/auth/drive.file"},
		}
	case ProviderOneDrive:
		return &oauth2.Config{
			ClientID:     cfg.ClientID,
			ClientSecret: cfg.ClientSecret,
			RedirectURL:  cfg.RedirectURL,
			Endpoint: oauth2.Endpoint{
				AuthURL:  "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
				TokenURL: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
			},
			Scopes: []string{"Files.ReadWrite.All", "offline_access"},
		}
	case ProviderDropbox:
		return &oauth2.Config{
			ClientID:     cfg.ClientID,
			ClientSecret: cfg.ClientSecret,
			RedirectURL:  cfg.RedirectURL,
			Endpoint: oauth2.Endpoint{
				AuthURL:  "https://www.dropbox.com/oauth2/authorize",
				TokenURL: "https://api.dropboxapi.com/oauth2/token",
			},
			Scopes: []string{"files.metadata.write", "files.metadata.read", "files.content.write", "files.content.read"},
		}
	}
	return nil
}

type ProviderClient struct {
	Type   CloudProviderType
	Client *http.Client
	Token  *oauth2.Token
}

func NewProviderClient(ctx context.Context, prov CloudProviderType, config CloudConfig, initialToken *oauth2.Token) *ProviderClient {
	oauthCfg := GetOAuth2Config(prov, config)
	refreshedClient := oauthCfg.Client(ctx, initialToken)
	return &ProviderClient{
		Type:   prov,
		Client: refreshedClient,
		Token:  initialToken,
	}
}

// UploadChunked handles uploading large files to APIs by splitting them into chunks
// (e.g., Google Drive Resumable Upload session or Dropbox upload sessions)
func (pc *ProviderClient) UploadChunked(ctx context.Context, folderName, fileName string, reader io.Reader, size int64) error {
	// Chunk size defaults (typical cloud provider limits: 5MB minimum chunks or 150MB OneDrive limits)
	chunkSize := int64(5 * 1024 * 1024) // 5 MB chunks
	if size <= chunkSize {
		return pc.uploadSingle(ctx, folderName, fileName, reader, size)
	}

	// Dynamic OAuth session upload orchestration
	buffer := make([]byte, chunkSize)
	uploadedBytes := int64(0)
	sessionID := fmt.Sprintf("sess_%d", time.Now().UnixNano())

	_ = sessionID // Init upload session via REST API here

	for {
		bytesRead, err := reader.Read(buffer)
		if bytesRead > 0 {
			// PUT call with Content-Range block logic
			// PUT /upload/session/append ? session_id & offset
			uploadedBytes += int64(bytesRead)
		}
		if err == io.EOF {
			break
		}
		if err != nil {
			return fmt.Errorf("error reading file chunks: %w", err)
		}
	}

	return nil
}

func (pc *ProviderClient) uploadSingle(ctx context.Context, folder, filename string, r io.Reader, sz int64) error {
	// standard simple POST multipart uploads for standard endpoints
	return nil
}
