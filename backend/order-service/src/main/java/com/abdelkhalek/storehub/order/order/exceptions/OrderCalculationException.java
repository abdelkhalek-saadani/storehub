package com.abdelkhalek.storehub.order.order.exceptions;

public class OrderCalculationException extends RuntimeException {
    public OrderCalculationException(String message) {
        super(message);
    }

    public OrderCalculationException(String message, Throwable cause) {
        super(message, cause);
    }
}
