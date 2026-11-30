Module 11.7.B — Admin management
Requires successful Module 11.7.A. No SQL migration required.
Stop servers, verify ports free, back up source and database, extract into Hatch_Tracker root replacing files. Start with Start-HatchTracker.bat.
Owner: Profile > Manage Admins. Create an admin with unique Indian mobile and password >=12 characters, <=72 UTF-8 bytes. Use a separate Chrome profile for admin testing.
Test owner list/create/edit/reset/disable/enable; admin login and business access; admin direct /profile/admins redirects and GET /api/admins returns 403; disabled admin next protected request rejected; old password rejected after reset; owner protected; duplicate phone rejected.
No delete endpoint or role promotion. Mobile changes, password reset and status changes revoke existing sessions through securityVersion. In-flight requests may finish. Account notification preferences and auto-connect are later modules.
