package com.abdelkhalek.storehub.payment.dto;

import lombok.Getter;

import java.math.BigDecimal;
import java.util.UUID;


public record CreatePaymentRequest(
        UUID storeId,
         UUID orderId,
         UUID customerId,
         BigDecimal amount
) {
}