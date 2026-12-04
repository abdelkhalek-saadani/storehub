package com.abdelkhalek.storehub.payment.common.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

@Configuration
@Slf4j
@EnableConfigurationProperties(StorehubProperties.class)
@RequiredArgsConstructor
public class RabbitConfig {

    private final StorehubProperties props;

    @Bean
    MessageConverter jsonMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper);
    }

    @Bean
    TopicExchange topicExchange() {
        return new TopicExchange(props.rabbit().exchange(), true, false);
    }

    @Bean
    ObjectMapper objectMapper() {
        return new ObjectMapper().registerModule(new JavaTimeModule());
    }

    private static final List<QueueDef> QUEUE_DEFS = List.of(
            new QueueDef("payment.order.shipped.queue", "order.shipped")
    );

    private record QueueDef(String queueName, String routingKey) {}



    @Bean
    public SimpleRabbitListenerContainerFactory rabbitListenerContainerFactory(
            ConnectionFactory connectionFactory,
            MessageConverter converter) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setMessageConverter(converter);
        factory.setDefaultRequeueRejected(false);
        return factory;
    }

    @Bean
    Declarables topology() {
        String exchangeName = props.rabbit().exchange();
        String dlxName = exchangeName + ".dlx";

        TopicExchange exchange = new TopicExchange(exchangeName, true, false);
        TopicExchange dlx = new TopicExchange(dlxName, true, false);

        List<Declarable> declarables = new ArrayList<>(List.of(exchange, dlx));

        for (QueueDef def : QUEUE_DEFS) {
            Queue queue = QueueBuilder.durable(def.queueName())
                    .withArgument("x-dead-letter-exchange", dlxName)
                    .withArgument("x-dead-letter-routing-key", def.routingKey())
                    .build();

            String dlqName = def.queueName().replace(".queue", ".dlq");
            Queue dlq = QueueBuilder.durable(dlqName).build();

            declarables.add(queue);
            declarables.add(BindingBuilder.bind(queue).to(exchange).with(def.routingKey()));
            declarables.add(dlq);
            declarables.add(BindingBuilder.bind(dlq).to(dlx).with(def.routingKey()));
        }

        return new Declarables(declarables);
    }
}
