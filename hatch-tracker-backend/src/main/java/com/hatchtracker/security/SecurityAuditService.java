
package com.hatchtracker.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.stereotype.Service;

@Service
public class SecurityAuditService {

    private static final Logger logger =
        LoggerFactory.getLogger(
            SecurityAuditService.class
        );


    public void loginSucceeded(Long adminId) {

        logger.info(
            "SECURITY_EVENT=LOGIN_SUCCESS adminId={}",
            adminId
        );
    }


    public void loginFailed() {

        logger.warn(
            "SECURITY_EVENT=LOGIN_FAILED"
        );
    }


    public void loginRateLimited() {

        logger.warn(
            "SECURITY_EVENT=LOGIN_RATE_LIMITED"
        );
    }


    public void passwordChanged(Long adminId) {

        logger.info(
            "SECURITY_EVENT=PASSWORD_CHANGED adminId={}",
            adminId
        );
    }


    public void passwordChangeRejected(Long adminId) {

        logger.warn(
            "SECURITY_EVENT=PASSWORD_CHANGE_REJECTED adminId={}",
            adminId
        );
    }


    public void passwordChangeRateLimited(Long adminId) {

        logger.warn(
            "SECURITY_EVENT=PASSWORD_CHANGE_RATE_LIMITED adminId={}",
            adminId
        );
    }


    public void sessionRevoked(Long adminId) {

        logger.info(
            "SECURITY_EVENT=SESSION_REVOKED adminId={}",
            adminId
        );
    }


    public void invalidPrincipalDetected() {

        logger.warn(
            "SECURITY_EVENT=INVALID_AUTHENTICATION_PRINCIPAL"
        );
    }


    public void logoutSucceeded(Long adminId) {

        logger.info(
            "SECURITY_EVENT=LOGOUT_SUCCESS adminId={}",
            adminId
        );
    }
}
