package com.abdelkhalek.storehub.payment.exception;

public class PayPalApiException extends RuntimeException {
    public PayPalApiException(String message) {
        super(message);
    }

    public boolean hasIssue(String issue) {
        return getMessage() != null && getMessage().contains("\"" + issue + "\"");
    }

}