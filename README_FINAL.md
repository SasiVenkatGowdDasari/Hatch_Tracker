# Hatch_Tracker consolidated source release

Base: Complete_Latest plus Module11.8 and Module11.9_10. This is the complete source tree, not a database backup. No custom BAT or PowerShell launchers. Maven wrapper mvnw.cmd is retained.

## Existing installation
Stop both application terminals. Back up source and MySQL. Extract this archive over the existing Hatch_Tracker directory. Do not replace or drop the database. Module11.8 and 11.9 migrations must already be installed (as in the reported working installation); no new schema changes in this release. Remove old root Setup/Start/Stop-HatchTracker scripts if still present. Keep encrypted credentials outside project. Use existing credential import and Maven wrapper, npm run build and npm run preview. See conversation installation commands.

## Changes
Visible account ON/OFF switch; next schedule from account settings and connected device history; refresh schedule every 30 seconds; one retry with fresh browser subscription on cross-account conflict; same-tab serialization; retry on service worker activation. Registration modal close/save returns to originating route. Profile and dashboard entry links retain origin; batch register filters retain origin; batch detail includes customer identity. Public identity remains opt-in, never inferred from existing approvals. Public photos preserve aspect ratio. SQL console logging disabled.

## Validation limitations
85 frontend JS/JSX files parsed with TypeScript syntax parser. Full npm build unavailable: dependency cache missing packages. Java integration build and MySQL/browser/push/Cloudinary runtime tests not performed in this environment. Existing automated tests retained but not rerun; older tests may require adaptation. This is not a certification of bug-free or production-ready operation. Shared UI retained with targeted improvements, not a wholesale redesign of every screen. Historical migration files retained for reference, not to be rerun on the existing database.

## Acceptance checks
Owner/admin separate preferences; OFF prevents scheduled sends; ON restores schedule; next time IST; account switch in same browser; logout/login and restart; registration close/save from profile/dashboard; payment and batch register back with filters; authenticated identity; public identity only after explicit consent; verify all existing records and capacity. Production HTTPS and mobile push require separate deployment verification.
