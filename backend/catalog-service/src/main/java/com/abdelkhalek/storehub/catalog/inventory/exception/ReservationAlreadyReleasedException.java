package com.abdelkhalek.storehub.catalog.inventory.exception;

public class ReservationAlreadyReleasedException extends RuntimeException {
    public ReservationAlreadyReleasedException(String message) {
        super(message);
    }
}
