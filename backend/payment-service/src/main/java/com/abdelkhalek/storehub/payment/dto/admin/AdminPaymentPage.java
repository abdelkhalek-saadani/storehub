package com.abdelkhalek.storehub.payment.dto.admin;


import java.util.List;

public record AdminPaymentPage(List<AdminPaymentSummary> content, long totalElements, int page, int size) {}