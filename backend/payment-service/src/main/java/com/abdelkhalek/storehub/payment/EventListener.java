package com.abdelkhalek.storehub.payment;


import com.abdelkhalek.storehub.payment.entity.PaymentEntity;
import com.abdelkhalek.storehub.payment.event.OrderShippedEvent;
import com.abdelkhalek.storehub.payment.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class EventListener {

    private final PaymentService paymentService;

    @RabbitListener(queues = "payment.order.shipped.queue")
    public void handleOrderShipped(OrderShippedEvent event) {
        log.debug("Received OrderShipped event: {}", event);
        PaymentEntity p = paymentService.getPaymentByOrderId(event.orderId());
        String authorizationId = p.getAuthorizationId();
        paymentService.captureAuthorization(authorizationId);
    }

}