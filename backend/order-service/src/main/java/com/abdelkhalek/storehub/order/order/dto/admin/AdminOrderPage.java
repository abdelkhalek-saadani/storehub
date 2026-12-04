package com.abdelkhalek.storehub.order.order.dto.admin;


import java.util.List;

public record AdminOrderPage(List<AdminOrderSummary> content, long totalElements, int page, int size) {}