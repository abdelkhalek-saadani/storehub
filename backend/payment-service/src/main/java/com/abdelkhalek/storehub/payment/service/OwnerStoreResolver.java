package com.abdelkhalek.storehub.payment.service;


import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/** Asks the order service which store the caller owns, forwarding the caller's own token. */
@Component
public class OwnerStoreResolver {

    public record StoreResponse(UUID storeId, UUID ownerId) {}

    private final RestClient client;

    public OwnerStoreResolver(RestClient.Builder builder,
                              @Value("${storehub.order-base-url}") String baseUrl) {
        this.client = builder.baseUrl(baseUrl).build();
    }

    public StoreResponse currentStore(Jwt jwt) {
        try {
            StoreResponse res = client.get().uri("/api/admin/store")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt.getTokenValue())
                    .retrieve()
                    .body(StoreResponse.class);
            if (res == null || res.storeId() == null) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You don't own a store");
            }
            return res;
        } catch (RestClientResponseException e) {
            throw new ResponseStatusException(e.getStatusCode(), "Could not verify your store");
        } catch (ResourceAccessException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The order service is not reachable");
        }
    }
}