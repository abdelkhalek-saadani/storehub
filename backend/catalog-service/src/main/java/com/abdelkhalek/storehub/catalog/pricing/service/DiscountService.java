package com.abdelkhalek.storehub.catalog.pricing.service;

import com.abdelkhalek.storehub.catalog.pricing.domain.models.DiscountType;
import com.abdelkhalek.storehub.catalog.pricing.domain.models.DiscountWithProductIds;
import com.abdelkhalek.storehub.catalog.pricing.domain.models.discountrule.*;
import com.abdelkhalek.storehub.catalog.pricing.dto.DiscountRequest;
import com.abdelkhalek.storehub.catalog.pricing.dto.DiscountResponse;
import com.abdelkhalek.storehub.catalog.pricing.entity.DiscountEntity;
import com.abdelkhalek.storehub.catalog.pricing.exception.DiscountOverlapException;
import com.abdelkhalek.storehub.catalog.pricing.repository.DiscountRepository;
import com.abdelkhalek.storehub.catalog.product.entity.ProductEntity;
import com.abdelkhalek.storehub.catalog.product.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;


@Service
@RequiredArgsConstructor
public class DiscountService {

    private final DiscountRepository discountRepository;
    private final ProductRepository productRepository;

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);


    public List<DiscountWithProductIds> findActiveDiscounts(UUID storeId, List<UUID> productIds) {
        return discountRepository.findActiveDiscountsForProducts(storeId, productIds, Instant.now())
                .stream()
                .map(d -> new DiscountWithProductIds(
                        d.getId(), d.getStoreId(), d.getType(), d.getRule(),
                        d.getStartsAt(), d.getEndsAt(),
                        d.getProducts().stream().map(ProductEntity::getId).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DiscountResponse> list(UUID storeId) {
        return discountRepository.findAllByStoreIdWithProducts(storeId).stream()
                .map(DiscountResponse::from)
                .toList();
    }

    @Transactional
    public DiscountResponse create(UUID storeId,String name, DiscountRule rule, Instant startsAt,
                                   Instant endsAt, Set<UUID> productIds) {
        validate( rule, startsAt, endsAt);
        Set<ProductEntity> products = loadProducts(storeId, productIds);
        for (ProductEntity product : products) {
            if (discountRepository.existsOverlappingForProduct(
                    storeId, product.getId(), startsAt, endsAt)) {
                throw new DiscountOverlapException(product.getId(), startsAt, endsAt);
            }
        }
        DiscountEntity discount = DiscountEntity.builder()
                .storeId(storeId)
                .name(name)
                .type(typeOf(rule))
                .rule(rule)
                .startsAt(startsAt)
                .endsAt(endsAt)
                .products(products)
                .build();

        return DiscountResponse.from(discountRepository.save(discount));
    }

    @Transactional
    public DiscountResponse update(UUID storeId, UUID id,String name, DiscountRule rule,
                                   Instant startsAt,
                                   Instant endsAt, Set<UUID> productIds) {
        validate(rule, startsAt, endsAt);

        DiscountEntity discount = find(storeId, id);
        if (!discount.getEndsAt().isAfter(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Expired discounts can no longer be edited");
        }
        Set<ProductEntity> products = loadProducts(storeId, productIds);
        for (ProductEntity product : products) {
            if (discountRepository.existsOverlappingForProductExcluding(
                    storeId, product.getId(), id, startsAt, endsAt)) {
                throw new DiscountOverlapException(product.getId(), startsAt, endsAt);
            }
        }
        discount
                .setName(name)
                .setRule(rule)
                .setStartsAt(startsAt)
                .setEndsAt(endsAt)
                .setProducts(products);
        return DiscountResponse.from(discountRepository.save(discount));
    }

    @Transactional
    public void delete(UUID storeId, UUID id) {
        DiscountEntity discount = find(storeId, id);
        if (!discount.getEndsAt().isAfter(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Expired discounts are kept for history");
        }
        discountRepository.delete(discount);
    }

    private DiscountEntity find(UUID storeId, UUID id) {
        return discountRepository.findByIdAndStoreId(id, storeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found"));
    }

    /**
     * Same message for "missing" and "belongs to another store", so ids can't be probed.
     */
    private Set<ProductEntity> loadProducts(UUID storeId, Set<UUID> ids) {
        List<ProductEntity> found = productRepository.findAllById(ids);
        boolean ok = found.size() == ids.size()
                && found.stream().allMatch(p -> storeId.equals(p.getStoreId()));
        if (!ok) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "One or more products do not exist");
        }
        return new HashSet<>(found);
    }

    private static DiscountType typeOf(DiscountRule rule) {
        return switch (rule) {
            case PercentageOff ignored -> DiscountType.PERCENTAGE_OFF;
            case FixedAmountOff ignored -> DiscountType.FIXED_AMOUNT_OFF;
            case BuyXGetY ignored -> DiscountType.BUY_X_GET_Y;
            case Quantity ignored -> DiscountType.QUANTITY;
        };
    }

    private void validate(DiscountRule rule, Instant startsAt,
                          Instant endsAt) {

        if (!startsAt.isBefore(endsAt))
            throw new IllegalArgumentException("Start date must be before end date");
        if (!endsAt.isAfter(Instant.now()))
            throw new IllegalArgumentException("End date must be in the future");

        switch (rule) {
            case PercentageOff r -> checkPercent(r.percent());
            case FixedAmountOff r -> {
                if (r.amount() == null || r.amount().signum() <= 0)
                    throw new IllegalArgumentException("Amount must be greater than 0");
            }
            case BuyXGetY r -> {
                if (r.requiredQty() < 1 || r.freeQty() < 1)
                    throw new IllegalArgumentException("Buy and free quantities must be at least 1");
            }
            case Quantity r -> {
                if (r.minimumQuantity() < 2)
                    throw new IllegalArgumentException("Minimum quantity must be at least 2");
                checkPercent(r.percentage());
            }
        }
    }

    private static void checkPercent(BigDecimal value) {
        if (value == null || value.signum() <= 0 || value.compareTo(HUNDRED) > 0) {
            throw new IllegalArgumentException("Percentage must be greater than 0 and at most " +
                    "100");
        }
    }


}