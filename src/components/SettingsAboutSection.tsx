import { AlertCircle, CheckCircle2, Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import azurerippleLogoUrl from "../assets/logo.png";
import { useAppUpdater } from "../hooks/useAppUpdater";
import { useOpenExternalUrl } from "../hooks/useOpenExternalUrl";
import { AZURERIPPLE_REPO_URL } from "../lib/appLinks";
import type { Translator } from "../lib/settingsTypes";
import { Button } from "./ui/button";

interface SettingsAboutSectionProps {
  t: Translator;
}

export function SettingsAboutSection({ t }: SettingsAboutSectionProps) {
  const openExternal = useOpenExternalUrl();
  const isZh = t("aboutTitle") === "关于";
  const updater = useAppUpdater(isZh);
  const { state } = updater;

  const isBusy =
    state.status === "checking" ||
    state.status === "downloading" ||
    state.status === "installing";

  const handleCheckUpdate = async () => {
    const result = await updater.checkForUpdate();
    if (result.status === "up-to-date") {
      toast.success(t("aboutUpToDate"), { duration: 2200 });
    } else if (result.status === "error") {
      toast.error(result.message, { duration: 4000 });
    }
  };

  return (
    <div className="settings-about">
      <div className="settings-about-hero">
        <div className="settings-about-logo-frame">
          <img
            alt=""
            aria-hidden="true"
            className="settings-about-logo"
            draggable={false}
            src={azurerippleLogoUrl}
          />
        </div>
        <h2 id="settings-section-panel-heading">{t("aboutTitle")}</h2>
        <span className="settings-about-version">
          {t("aboutVersion")} V{__APP_VERSION__}
        </span>

        <div className="settings-about-updater">
          <Button
            className="settings-about-check-btn"
            disabled={isBusy}
            onClick={() => void handleCheckUpdate()}
            size="sm"
            type="button"
            variant="outline"
          >
            <RefreshCw
              aria-hidden="true"
              className={state.status === "checking" ? "spin" : undefined}
            />
            {state.status === "checking"
              ? t("aboutCheckingUpdate")
              : t("aboutCheckUpdate")}
          </Button>
        </div>
      </div>

      {state.status === "up-to-date" ? (
        <div className="settings-about-status-pill" data-tone="success">
          <CheckCircle2 aria-hidden="true" />
          <span>{t("aboutUpToDate")}</span>
        </div>
      ) : null}

      {state.status === "error" ? (
        <div className="settings-about-status-pill" data-tone="error">
          <AlertCircle aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {state.status === "available" ||
      state.status === "downloading" ||
      state.status === "installing" ? (
        <section className="settings-about-update-card">
          <header className="settings-about-update-header">
            <span className="settings-about-update-title">
              {t("aboutNewVersionFound")}
            </span>
            <span className="settings-about-version">V{state.version}</span>
          </header>

          {state.status !== "installing" ? (
            <div className="settings-about-update-body">
              {state.body || t("aboutNoReleaseNotes")}
            </div>
          ) : null}

          {state.status === "available" ? (
            <div className="settings-about-update-actions">
              <Button
                onClick={() => void updater.installUpdate()}
                size="sm"
                type="button"
              >
                <Download aria-hidden="true" />
                {t("aboutUpdateNow")}
              </Button>
            </div>
          ) : (
            <div className="settings-about-progress-wrap">
              <div className="settings-about-progress-meta">
                <span>
                  {state.status === "installing"
                    ? t("aboutInstallingUpdate")
                    : t("aboutDownloadingUpdate")}
                </span>
                <span className="settings-about-progress-percent">
                  {state.status === "installing" ? "100%" : `${state.percent}%`}
                </span>
              </div>
              <div
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={
                  state.status === "installing" ? 100 : state.percent
                }
                className="settings-about-progress-track"
                role="progressbar"
              >
                <div
                  className="settings-about-progress-fill"
                  style={{
                    width: `${
                      state.status === "installing" ? 100 : state.percent
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </section>
      ) : null}

      <div className="settings-about-meta">
        <p className="settings-about-line">{t("aboutBuiltWith")}</p>
        <p className="settings-about-line">
          <a
            className="settings-about-link"
            href={AZURERIPPLE_REPO_URL}
            onClick={(event) => {
              event.preventDefault();
              void openExternal(AZURERIPPLE_REPO_URL);
            }}
            rel="noreferrer"
          >
            {t("aboutRepoLink")}
          </a>
        </p>
        <p className="settings-about-line settings-about-license">
          {t("aboutLicenseNotice")}
        </p>
      </div>
    </div>
  );
}
